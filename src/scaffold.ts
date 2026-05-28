import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const TEMPLATE_VAR_RE = /\{\{(\w+)\}\}/g
const TRAILING_NEWLINES_RE = /\n*$/

export const OWN_PACKAGE_ROOT = path.resolve(__dirname, '..')
export const TEMPLATE_DIR = path.join(OWN_PACKAGE_ROOT, 'template')
export const AIEX_CLI_LATEST = 'latest'

export function isDir(p: string): boolean {
  try {
    return statSync(p).isDirectory()
  }
  catch {
    return false
  }
}

export function read(p: string): string {
  return readFileSync(p, 'utf-8')
}

export function write(p: string, content: string): void {
  mkdirSync(path.dirname(p), { recursive: true })
  writeFileSync(p, content)
}

export function sortKeys<T extends Record<string, unknown>>(obj: T): T {
  const sorted: Record<string, unknown> = {}
  for (const key of Object.keys(obj).sort())
    sorted[key] = obj[key]
  return sorted as T
}

export function renderContent(content: string, vars: Record<string, string>): string {
  return content.replace(TEMPLATE_VAR_RE, (_, key) => {
    return key in vars ? vars[key] : `{{${key}}}`
  })
}

export function mergePackageJson(src: string, dest: string, vars?: Record<string, string>): void {
  const existing = existsSync(dest) ? JSON.parse(read(dest)) : {}
  let raw = read(src)
  if (vars)
    raw = renderContent(raw, vars)
  const incoming = JSON.parse(raw)

  const merged = {
    ...existing,
    ...incoming,
    dependencies: { ...existing.dependencies, ...incoming.dependencies },
    devDependencies: { ...existing.devDependencies, ...incoming.devDependencies },
    scripts: { ...existing.scripts, ...incoming.scripts },
  }

  if (incoming.dependencies || incoming.devDependencies) {
    merged.dependencies = sortKeys(merged.dependencies)
    merged.devDependencies = sortKeys(merged.devDependencies)
  }
  if (incoming.scripts)
    merged.scripts = sortKeys(merged.scripts)

  write(dest, `${JSON.stringify(merged, null, 2)}\n`)
}

export function copyDir(src: string, dest: string, vars?: Record<string, string>): void {
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destName = entry.name.startsWith('_') ? `.${entry.name.slice(1)}` : entry.name
    const destPath = path.join(dest, destName)

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath, vars)
    }
    else if (entry.name === 'package.json') {
      mergePackageJson(srcPath, destPath, vars)
    }
    else if (destName === '.gitignore' && existsSync(destPath)) {
      const existing = read(destPath)
      let addon = read(srcPath)
      if (vars)
        addon = renderContent(addon, vars)
      if (!existing.includes(addon.trim().split('\n')[0]!))
        write(destPath, `${existing.replace(TRAILING_NEWLINES_RE, '')}\n${addon}`)
    }
    else {
      let content = read(srcPath)
      if (vars)
        content = renderContent(content, vars)
      write(destPath, content)
    }
  }
}

export function inferPackageManager(): string {
  // eslint-disable-next-line node/prefer-global/process
  const agent = process.env.npm_config_user_agent || ''
  if (agent.startsWith('pnpm'))
    return 'pnpm'
  if (agent.startsWith('yarn'))
    return 'yarn'
  if (agent.startsWith('bun'))
    return 'bun'
  return 'npm'
}

export function getInstallCmd(pm: string): string {
  const cmds: Record<string, string> = {
    pnpm: 'pnpm install',
    yarn: 'yarn',
    bun: 'bun install',
    npm: 'npm install',
  }
  return cmds[pm] || 'npm install'
}

export const VALID_PACKAGE_NAME_RE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/
