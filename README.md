# worKampo

Multi-tenant SaaS base on Cloudflare Workers.

## Requirements

- Node.js 24 (`.nvmrc`)
- pnpm (version pinned in `package.json`)
- [gitleaks](https://github.com/gitleaks/gitleaks) on the `PATH`, used by the pre-commit hook

## Getting started

```bash
pnpm install
pnpm dev
```

`pnpm dev` serves the landing, the help and the app with test data. `pnpm go <ticket>` has a ticket built, reviewed, merged and running in staging by an agent. How everything works, for people and for agents: [`AGENTS.md`](AGENTS.md). The rest of the documents: [`docs/`](docs/README.md).

## Root of the repo

Only what a tool reads from the root stays here; code and data live in `apps/`, `packages/` and `scripts/`.

| File or folder                            | Read by            | Why at the root                                          |
| ----------------------------------------- | ------------------ | -------------------------------------------------------- |
| `package.json`                            | pnpm, Turborepo    | The workspace root and its scripts                       |
| `pnpm-workspace.yaml`                     | pnpm               | Declares the workspace packages                          |
| `pnpm-lock.yaml`                          | pnpm               | One lockfile for the whole workspace                     |
| `turbo.json`                              | Turborepo          | Task pipeline of every package                           |
| `tsconfig.base.json`                      | TypeScript         | Shared compiler options every package extends            |
| `.npmrc`                                  | pnpm               | Registry and install settings                            |
| `.nvmrc`                                  | nvm, CI            | The Node.js version                                      |
| `biome.json`                              | Biome              | Format and lint rules of the whole repo                  |
| `knip.json`                               | knip               | Unused files, exports and dependencies across workspaces |
| `.dependency-cruiser.cjs`                 | dependency-cruiser | Architecture rules over `apps/` and `packages/`          |
| `lefthook.yml`                            | lefthook           | What each commit checks                                  |
| `.editorconfig`                           | Editors            | Indentation and line endings                             |
| `.gitattributes`, `.gitignore`            | Git                | Line endings and ignored files                           |
| `.github/`                                | GitHub, Renovate   | Workflows, templates, `renovate.json`                    |
| `.coderabbit.yaml`                        | CodeRabbit         | Review settings, read only from the root                 |
| `AGENTS.md`, `CLAUDE.md`                  | Coding agents      | The rules, on one page; the second only points to it     |
| `.claude/`                                | Claude Code        | What an agent may not do                                 |
| `README.md`                               | People, GitHub     | The repo's front page                                    |
| `project.yaml`                            | `scripts/`         | The project profile: accounts, environments, services    |
| `.work/`                                  | `pnpm go`          | What a ticket is written with; never on `master`         |
| `apps/`, `packages/`, `scripts/`, `docs/` | Everyone           | Apps, shared packages, repo tooling and documentation    |

## License

© worKampo. All rights reserved. The source is visible but not licensed for any use.
