import { execSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { cancel, confirm, intro, isCancel, note, outro, spinner, text } from '@clack/prompts'
import pc from 'picocolors'
import {
  AIEX_CLI_LATEST,
  copyDir,
  getInstallCmd,
  inferPackageManager,
  TEMPLATE_DIR,
  VALID_PACKAGE_NAME_RE,
} from './scaffold'

process.on('uncaughtException', (error) => {
  console.error(error)
  process.exit(1)
})

process.on('unhandledRejection', (reason) => {
  const error = reason instanceof Error ? reason : new Error(String(reason))
  console.error(error)
  process.exit(1)
})

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const argProjectName = args[0] && !args[0].startsWith('-') ? args[0] : undefined

  intro(pc.inverse(' create-aiex '))

  // ── Project name ──
  const projectName = argProjectName
    || await text({
      message: 'Project name:',
      placeholder: 'my-extraction-project',
      validate(value) {
        if (!value)
          return 'Project name is required'
        if (!VALID_PACKAGE_NAME_RE.test(value))
          return 'Invalid package name (lowercase, hyphens allowed)'
        return undefined
      },
    })

  if (isCancel(projectName)) {
    cancel('Cancelled')
    process.exit(0)
  }

  const targetDir = path.resolve(process.cwd(), projectName as string)
  let packageName = projectName as string

  // ── Check directory ──
  if (existsSync(targetDir)) {
    const overwrite = await confirm({
      message: `Directory ${pc.cyan(projectName as string)} already exists. Overwrite?`,
      initialValue: false,
    })

    if (isCancel(overwrite) || !overwrite) {
      cancel('Cancelled')
      process.exit(0)
    }
  }

  // ── Package name validation ──
  if (!VALID_PACKAGE_NAME_RE.test(packageName)) {
    const fixed = await text({
      message: 'Invalid package name. Enter a valid npm package name:',
      placeholder: packageName.replace(/[^a-z0-9-~._]/g, '-').toLowerCase(),
      validate(value) {
        if (!value)
          return 'Package name is required'
        if (!VALID_PACKAGE_NAME_RE.test(value))
          return 'Lowercase letters, hyphens, and dots allowed'
        return undefined
      },
    })
    if (isCancel(fixed)) {
      cancel('Cancelled')
      process.exit(0)
    }
    packageName = fixed as string
  }

  // ── Additional options ──
  const initGit = await confirm({
    message: 'Initialize a git repository?',
    initialValue: true,
  })
  if (isCancel(initGit)) {
    cancel('Cancelled')
    process.exit(0)
  }

  const installDeps = await confirm({
    message: 'Install dependencies?',
    initialValue: true,
  })
  if (isCancel(installDeps)) {
    cancel('Cancelled')
    process.exit(0)
  }

  const pm = inferPackageManager()

  // ── Scaffold ──
  const s = spinner()
  s.start('Scaffolding project...')

  // Create target directory
  mkdirSync(targetDir, { recursive: true })

  // Render base template with variable substitution
  copyDir(path.join(TEMPLATE_DIR, 'base'), targetDir, {
    PROJECT_NAME: packageName,
    AIEX_CLI_VERSION: AIEX_CLI_LATEST,
  })

  s.stop('Project scaffolded')

  // ── Git init ──
  if (initGit) {
    const gs = spinner()
    gs.start('Initializing git repository...')
    try {
      execSync('git init', { cwd: targetDir, stdio: 'ignore' })
      execSync('git add .', { cwd: targetDir, stdio: 'ignore' })
      execSync('git commit -m "chore: initial scaffold from create-aiex"', { cwd: targetDir, stdio: 'ignore' })
      gs.stop('Git repository initialized')
    }
    catch {
      gs.stop('Git initialization skipped (git not available?)')
    }
  }

  // ── Install deps ──
  if (installDeps) {
    const is = spinner()
    is.start('Installing dependencies...')
    try {
      execSync(getInstallCmd(pm), { cwd: targetDir, stdio: 'ignore' })
      is.stop('Dependencies installed')
    }
    catch {
      is.stop('Dependency installation failed — run the install command manually')
    }
  }

  // ── Done ──
  const relativeDir = path.relative(process.cwd(), targetDir) || '.'

  note(
    [
      `  ${pc.bold('Done!')} Project created in ${pc.cyan(relativeDir)}`,
      '',
      '  Get started:',
      ...(relativeDir !== '.' ? [`  ${pc.green(`cd ${relativeDir}`)}`] : []),
      '',
      `  Place your documents (PDFs, images, text) in ${pc.dim('input/')}, then run:`,
      '',
      `  ${pc.green('npm run extract:all -- --schema my-schema')}  ${pc.dim('Batch extract all documents')}`,
      `  ${pc.green('npm run watch -- --schema my-schema')}        ${pc.dim('Watch input/ for new files')}`,
      `  ${pc.green('npm run web')}                                ${pc.dim('Launch the web UI')}`,
      `  ${pc.green('npm run schema:push')}                        ${pc.dim('Generate DB from schemas')}`,
      `  ${pc.green('npm run export')}                             ${pc.dim('Export data to CSV/XLSX')}`,
      `  ${pc.green('npm run doctor')}                             ${pc.dim('System diagnostics')}`,
    ].join('\n'),
  )

  outro(pc.green(`Happy extracting! (${pm} run web to get started)`))
}

main()
