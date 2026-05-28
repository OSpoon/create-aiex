import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  copyDir,
  getInstallCmd,
  inferPackageManager,
  mergePackageJson,
  renderContent,
  sortKeys,
  VALID_PACKAGE_NAME_RE,
  write,
} from '../src/scaffold'

function tmpDir(): string {
  const dir = join(tmpdir(), `create-aiex-test-${randomUUID()}`)
  return dir
}

function read(p: string): string {
  return readFileSync(p, 'utf-8')
}

describe('sortKeys', () => {
  it('sorts object keys alphabetically', () => {
    expect(sortKeys({ b: 1, a: 2, c: 3 })).toEqual({ a: 2, b: 1, c: 3 })
  })

  it('handles empty objects', () => {
    expect(sortKeys({})).toEqual({})
  })
})

describe('renderContent', () => {
  it('replaces {{VARS}} with values', () => {
    const result = renderContent('Hello {{NAME}}, version {{VER}}', { NAME: 'World', VER: '1.0' })
    expect(result).toBe('Hello World, version 1.0')
  })

  it('leaves unreplaced vars intact', () => {
    const result = renderContent('Hello {{NAME}}', {})
    expect(result).toBe('Hello {{NAME}}')
  })
})

describe('mergePackageJson', () => {
  it('merges two simple package.jsons', () => {
    const dir = tmpDir()

    write(join(dir, 'base.json'), JSON.stringify({
      name: 'test',
      scripts: { build: 'echo build' },
      dependencies: { vue: '^3.0.0' },
    }))

    write(join(dir, 'feature.json'), JSON.stringify({
      scripts: { test: 'echo test' },
      devDependencies: { vitest: '^1.0.0' },
    }))

    mergePackageJson(join(dir, 'feature.json'), join(dir, 'base.json'))

    const merged = JSON.parse(read(join(dir, 'base.json')))
    expect(merged.name).toBe('test')
    expect(merged.scripts).toEqual({ build: 'echo build', test: 'echo test' })
    expect(merged.dependencies).toEqual({ vue: '^3.0.0' })
    expect(merged.devDependencies).toEqual({ vitest: '^1.0.0' })
  })

  it('favors incoming top-level fields', () => {
    const dir = tmpDir()

    write(join(dir, 'a.json'), JSON.stringify({ name: 'old', type: 'module', scripts: {} }))
    write(join(dir, 'b.json'), JSON.stringify({ name: 'new' }))

    mergePackageJson(join(dir, 'b.json'), join(dir, 'a.json'))

    const merged = JSON.parse(read(join(dir, 'a.json')))
    expect(merged.name).toBe('new')
  })

  it('renders variables in incoming package.json', () => {
    const dir = tmpDir()

    write(join(dir, 'base.json'), JSON.stringify({
      name: 'placeholder',
      dependencies: { 'aiex-cli': '{{AIEX_CLI_VERSION}}' },
    }))

    mergePackageJson(join(dir, 'base.json'), join(dir, 'base.json'), {
      AIEX_CLI_VERSION: 'latest',
    })

    const merged = JSON.parse(read(join(dir, 'base.json')))
    expect(merged.dependencies['aiex-cli']).toBe('latest')
  })
})

describe('copyDir', () => {
  it('copies files and renames underscore-prefixed files', () => {
    const src = tmpDir()
    const dest = tmpDir()

    write(join(src, '_gitignore'), 'node_modules\n')
    write(join(src, 'hello.txt'), 'world')

    copyDir(src, dest)

    expect(existsSync(join(dest, '.gitignore'))).toBe(true)
    expect(existsSync(join(dest, '_gitignore'))).toBe(false)
    expect(read(join(dest, '.gitignore'))).toBe('node_modules\n')
    expect(read(join(dest, 'hello.txt'))).toBe('world')
  })

  it('renders {{VARS}} in file contents', () => {
    const src = tmpDir()
    const dest = tmpDir()

    write(join(src, 'file.txt'), 'Hello {{NAME}}')

    copyDir(src, dest, { NAME: 'World' })

    expect(read(join(dest, 'file.txt'))).toBe('Hello World')
  })

  it('renders {{VARS}} in package.json', () => {
    const src = tmpDir()
    const dest = tmpDir()

    write(join(src, 'package.json'), JSON.stringify({
      name: '{{PROJECT_NAME}}',
      dependencies: { 'aiex-cli': '{{AIEX_CLI_VERSION}}' },
    }))

    copyDir(src, dest, { PROJECT_NAME: 'my-app', AIEX_CLI_VERSION: 'latest' })

    const pkg = JSON.parse(read(join(dest, 'package.json')))
    expect(pkg.name).toBe('my-app')
    expect(pkg.dependencies['aiex-cli']).toBe('latest')
  })

  it('handles nested directories', () => {
    const src = tmpDir()
    const dest = tmpDir()

    write(join(src, 'nested', 'dir', 'test.json'), '{"type": "object"}')

    copyDir(src, dest)

    expect(read(join(dest, 'nested', 'dir', 'test.json'))).toBe('{"type": "object"}')
  })

  it('merges package.json with existing', () => {
    const src = tmpDir()
    const dest = tmpDir()

    write(join(dest, 'package.json'), JSON.stringify({
      name: 'project',
      scripts: { build: 'vite build' },
    }))

    write(join(src, 'package.json'), JSON.stringify({
      scripts: { test: 'vitest' },
      devDependencies: { vitest: '^1.0.0' },
    }))

    copyDir(src, dest)

    const pkg = JSON.parse(read(join(dest, 'package.json')))
    expect(pkg.name).toBe('project')
    expect(pkg.scripts).toEqual({ build: 'vite build', test: 'vitest' })
    expect(pkg.devDependencies).toEqual({ vitest: '^1.0.0' })
  })

  it('appends to existing .gitignore', () => {
    const src = tmpDir()
    const dest = tmpDir()

    write(join(dest, '.gitignore'), 'node_modules\n')
    write(join(src, '_gitignore'), '.env\n')

    copyDir(src, dest)

    const content = read(join(dest, '.gitignore'))
    expect(content).toContain('node_modules')
    expect(content).toContain('.env')
  })

  it('does not duplicate gitignore entries', () => {
    const src = tmpDir()
    const dest = tmpDir()

    write(join(dest, '.gitignore'), 'node_modules\n')
    write(join(src, '_gitignore'), 'node_modules\n')

    copyDir(src, dest)

    const content = read(join(dest, '.gitignore'))
    expect(content.match(/node_modules/g)!.length).toBe(1)
  })
})

describe('inferPackageManager', () => {
  const OGA = process.env.npm_config_user_agent

  afterEach(() => {
    if (OGA !== undefined)
      process.env.npm_config_user_agent = OGA
    else
      delete process.env.npm_config_user_agent
  })

  it('detects pnpm', () => {
    process.env.npm_config_user_agent = 'pnpm/10.0.0 node/v23.0.0'
    expect(inferPackageManager()).toBe('pnpm')
  })

  it('detects npm', () => {
    process.env.npm_config_user_agent = 'npm/10.0.0 node/v23.0.0'
    expect(inferPackageManager()).toBe('npm')
  })

  it('detects yarn', () => {
    process.env.npm_config_user_agent = 'yarn/4.0.0 node/v23.0.0'
    expect(inferPackageManager()).toBe('yarn')
  })

  it('defaults to npm when unknown', () => {
    delete process.env.npm_config_user_agent
    expect(inferPackageManager()).toBe('npm')
  })
})

describe('getInstallCmd', () => {
  it('returns correct commands', () => {
    expect(getInstallCmd('pnpm')).toBe('pnpm install')
    expect(getInstallCmd('npm')).toBe('npm install')
    expect(getInstallCmd('yarn')).toBe('yarn')
    expect(getInstallCmd('bun')).toBe('bun install')
  })

  it('falls back to npm install for unknown', () => {
    expect(getInstallCmd('unknown')).toBe('npm install')
  })
})

describe('vALID_PACKAGE_NAME_RE', () => {
  it('accepts valid npm package names', () => {
    expect(VALID_PACKAGE_NAME_RE.test('my-project')).toBe(true)
    expect(VALID_PACKAGE_NAME_RE.test('@scope/my-project')).toBe(true)
    expect(VALID_PACKAGE_NAME_RE.test('my.project')).toBe(true)
    expect(VALID_PACKAGE_NAME_RE.test('my_project')).toBe(true)
  })

  it('rejects invalid names', () => {
    expect(VALID_PACKAGE_NAME_RE.test('My Project')).toBe(false)
    expect(VALID_PACKAGE_NAME_RE.test(' leading-space')).toBe(false)
    expect(VALID_PACKAGE_NAME_RE.test('')).toBe(false)
  })
})

describe('end-to-end scaffolding', () => {
  it('scaffolds a complete project from the base template', () => {
    const dest = tmpDir()
    const templateBase = join(__dirname, '..', 'template', 'base')

    copyDir(templateBase, dest, {
      PROJECT_NAME: 'test-sca-ffold',
      AIEX_CLI_VERSION: 'latest',
    })

    // package.json rendered with vars
    const pkg = JSON.parse(read(join(dest, 'package.json')))
    expect(pkg.name).toBe('test-sca-ffold')
    expect(pkg.dependencies['aiex-cli']).toBe('latest')

    // _gitignore -> .gitignore
    expect(existsSync(join(dest, '.gitignore'))).toBe(true)

    // _editorconfig -> .editorconfig
    expect(existsSync(join(dest, '.editorconfig'))).toBe(true)

    // .aiex/ai-config.json
    const aiConfig = JSON.parse(read(join(dest, '.aiex', 'ai-config.json')))
    expect(aiConfig.provider.baseURL).toBeTruthy()
    expect(aiConfig.provider.apiKey).toBe('')

    // .aiex/schema/customers.json
    const schema = JSON.parse(read(join(dest, '.aiex', 'schema', 'customers.json')))
    expect(schema.title).toBe('Customer')
    expect(schema.properties.name).toBeDefined()
  })
})
