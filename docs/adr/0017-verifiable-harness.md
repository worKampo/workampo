---
status: accepted
date: 2026-11-13
---

# ADR-0017: Verifiable harness

## Context

A task, a wave and a ticket each need one objective definition of done that runs the same locally, in pre-commit and in CI. The repo also needs consistent hygiene rules from the start.

## Decision

- `pnpm check` (typecheck + lint + tests) is the only definition of done for a task or wave: local, pre-commit and CI. The definition of done of a ticket is the Definition of Done ([ADR-0034](archive/0034-prds-slicing-and-ticket-format.md)).
- Tests run inside workerd with local D1/KV: `@cloudflare/vitest-plugin` (formerly `vitest-pool-workers`), Vitest ≥ 4.1. Migrations in tests with `applyD1Migrations()`.
- Lint and format with **Biome**; architecture rules with **dependency-cruiser** (e.g. a route does not import D1 directly; `packages/*` does not import from `apps/*`).
- Git hooks with **lefthook**: `pnpm check` and gitleaks in pre-commit. The tests of the first wave go in as expected failures (`it.fails`) and acceptance scenarios do not run in pre-commit ([ADR-0020](archive/0020-ticket-lifecycle.md), [ADR-0030](archive/0030-test-designer.md)).
- **Repo hygiene** (2026-11-13):
  - **A single formatter**, Biome, mandatory across the whole repo (format checked in `pnpm check`).
  - **LF line endings**: `.gitattributes` with `* text=auto eol=lf` and `.editorconfig` (LF, UTF-8, 2-space indentation). Explicit exception, for this repo, to the person's general preference for CRLF: the code runs on Workers and Linux CI.
  - **Complete `.gitignore` from the start**: `node_modules/`, `*.tsbuildinfo`, `.turbo/`, `.wrangler/`, `dist/`, `.dev.vars*` except `.dev.vars.example`, `.env*` except `.env.example`, `playwright-report/`, `test-results/`, `coverage/`.
  - **Strict TypeScript**: `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride` and `verbatimModuleSyntax` in the base `tsconfig`.
  - **Node version pinned** in `.nvmrc` and `engines`, and pnpm's in `packageManager`.

## Consequences

See Decision.

## Updates

- 2026-12-19 (the person, plan of 2026-12-19 approved in the conversation; ticket 547): **the pre-commit checks only what the commit touches, and the full `pnpm check` runs once, before the PR.** Each commit ran the whole `pnpm check`, 5 to 10 minutes on a loaded machine, and a one-line CSS commit took 9 minutes; the person found the tickets too slow and asked for it to be fixed with no ceremony.
  - **Pre-commit**: gitleaks, and of `pnpm check` only what the staged files touch (`scripts/git/pre-commit/pre-commit.mjs`): typecheck, lint and tests of the touched workspaces (`turbo --filter=[HEAD]`, run only when a workspace, `e2e/` or a root config file is staged), Biome on the staged files, dependency-cruiser on the staged code, the repo checks that read every file in seconds (`project.yaml`, conventions, paths, docs and links, i18n keys, migration headers), and the tests of the touched `scripts/` folders (all of them when `scripts/lib` is touched). A docs-only commit runs only the repo checks. Knip (unused code) runs only in the full check.
  - **The full `pnpm check`** runs in `pnpm work pr`, before any commit or push, and stops it if it fails; CI does not change. It stays the definition of done of a ticket's PR. A task or a wave is done with its commit through the pre-commit.
- 2026-12-20 (the person, harness batch of notes 574 and 575, asked in the conversation with no ceremony): **the pre-commit runs only the tests the staged files reach, and line endings are LF from the agents' writes on.** Of the touched workspaces' tests, only those the staged files reach through their imports run (Vitest `--changed`; the whole suite when a shared test file is staged: a Vitest config, a setup file, `_shared/testing/`, or a workspace's styles, which tests read with `fs`; note 574). A Claude Code hook after `Write` and `Edit` leaves the files the agents write in LF; a staged file still with CRLF on disk sends the checks to the copy of the staged files, like an unstaged change, and the pre-commit never rewrites the disk nor the index (note 575).
- 2026-12-26 (the person, on reading in ticket 411 that a commit could take more than 10 minutes: «no habiamos hecho ajustes para reducir estos tiempos?», and to the proposal of note 686: «Sí, prepárala»): **a commit runs at most the tests beside its files when it reaches more than 40 test files.** A file that almost everything uses (the error codes, a locale) reaches almost the whole suite: one commit of ticket 411 reached 178 of the 268 test files of `modules/_core`, 570 s a run, with tests out of time from the load.
  - **Up to 40 test files** (`MAX_RELATED_TESTS`), nothing changes: every test the staged files reach. **Over it**, of those only the ones in the very folder of a staged file, not in its subfolders, the staged tests among them; with none, no test runs. One line says how many it reached, how many it runs, and that the rest run in `pnpm work pr`. The count is Vitest's own list (`vitest list --changed --filesOnly`), 3 to 5 s.
  - **Does not change**: the other checks of the pre-commit, the whole suite when a shared test file is staged, and the full suite in `pnpm work pr` and in CI, so nothing reaches `master` without it. The cost: a far failure shows when the PR is prepared, not in the commit.
- 2026-12-26: replaced in part by [ADR-0108](0108-tickets-from-the-console.md): `pnpm check` and what surrounded it are gone: a commit checks secrets, format and types, and the CI the rest.
