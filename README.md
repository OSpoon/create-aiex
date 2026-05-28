<p align="center">
  <a href="https://www.npmjs.com/package/create-aiex"><img src="https://img.shields.io/npm/v/create-aiex?style=flat&colorA=18181B&colorB=green" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/create-aiex"><img src="https://img.shields.io/npm/dm/create-aiex?style=flat&colorA=18181B&colorB=green" alt="npm downloads"></a>
  <a href="https://github.com/OSpoon/create-aiex/blob/main/LICENSE.md"><img src="https://img.shields.io/badge/license-MIT-green?style=flat&colorA=18181B&colorB=green" alt="license"></a>
</p>

<h1 align="center">create-aiex</h1>

<p align="center">
  <b>Scaffolding tool for aiex-cli projects — JSON Schema → SQLite with AI-powered extraction</b>
</p>

<p align="center">
  Define your data structure once. Generate a database. Extract documents into it.
</p>

<br>

```bash
npm create aiex@latest
```

<br>

## ✨ Features

- **Interactive scaffolding** — Project name, Git init, and dependency install prompts
- **Pre-configured project** — Comes with `.aiex/` (AI config + JSON Schema), `input/` directory, and ready-to-use scripts
- **Latest aiex-cli** — Scaffolded projects always depend on the latest aiex-cli version
- **Watch & Extract** — Preset commands: `extract:all`, `watch`, `web`, `schema:push`, `export`, `doctor`

<br>

## 🚀 Getting Started

### Create a new project

```bash
npm create aiex@latest
```

Or specify a project name directly:

```bash
npm create aiex@latest my-extraction-project
```

The interactive prompts will guide you through:

1. **Project name** — Enter a valid npm package name
2. **Git init** — Optionally initialize a Git repository
3. **Install dependencies** — Automatically install packages with your detected package manager

### Start extracting

```bash
cd my-extraction-project

# Place your documents (PDFs, images, text) in the input/ directory,
# then run batch extraction against a schema:
npx aiex extract --dir ./input --schema my-schema

# Or launch the web UI to design schemas and configure AI:
npx aiex web
```

<br>

## 📦 Scaffolded Project

```text
├── .aiex/
│   ├── ai-config.json          # AI provider, models, and prompt templates
│   └── schema/
│       └── customers.json      # Example JSON Schema table definition
├── input/                      # Default document source directory
├── .editorconfig
├── .gitignore
└── package.json                # Pre-configured with aiex-cli and scripts
```

### Available scripts

| Command | Description |
| --- | --- |
| `npm run extract:all -- --schema <name>` | Batch extract all documents in `input/` |
| `npm run watch -- --schema <name>` | Watch `input/` for new files and auto-extract |
| `npm run web` | Launch the web configuration UI |
| `npm run schema:push` | Generate SQLite database from JSON Schema files |
| `npm run export` | Export extracted data to CSV/XLSX |
| `npm run doctor` | System diagnostics |

<br>

## 🛠 Development

```bash
pnpm install
pnpm run dev       # Watch mode
pnpm run build     # Build bundle
pnpm run test      # Run tests
pnpm run lint      # Lint source
pnpm run typecheck # TypeScript type check
```

### Release

```bash
pnpm run release
```

Bumps the version, creates a Git tag, and pushes — triggering GitHub Actions to publish to npm.

<br>

## 📄 License

[MIT](./LICENSE.md) © [OSpoon](https://github.com/OSpoon)
