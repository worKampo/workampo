Ticket #296 · Branch: feature/296-tests-cortos-400-lineas-por-archivo-de

## Seams and sharing

No provider, domain rule, text or shared client code: the ticket adds one convention rule and moves tests between files. The seams are what picks up a test file, and they do not change:

- Runners: `node --test "scripts/**/*.test.mjs"` (`check:repo`), vitest's default include in `apps/api`, `apps/web` and `packages/ui`, and the two projects of `modules/_core/vitest.config.ts` (`src/{domain,i18n,server/db,app}/**/*.test.{ts,tsx}`, `src/server/use-cases/**/*.test.ts`), Playwright's `**/*.e2e.ts`. Every new test file keeps the original's suffix, so it is picked up the same way.
- `pnpm check:pr` reads the `@id`s of the tests for the Examples check: an `@id` moves with its test and is never rewritten.
- dependency-cruiser's `no-tests-in-production` keeps tests out of production code; it learns the support files (below).

The rule:

- `testFileLengthErrors({ path, text })` in `scripts/conventions/file-rules.mjs`, next to `fileLengthErrors`, in the `PER_FILE` list of `conventions.mjs`. A test file is `.test.(ts|tsx|mjs)`, `.int.test.ts`, `.e2e.ts` or `.contract.ts` under `apps/`, `modules/`, `packages/` or `scripts/` (the same `LENGTH_SCOPE`); more than 400 lines (counted as `fileLengthErrors` counts, a final newline not counted) gives one error: `<path>: <n> lines, more than 400; split it by scenario`. No list of exceptions. `fileLengthErrors` does not change: tests stay outside the 200-line rule.
- Its test goes in a new file, `scripts/conventions/conventions.test-files.test.mjs`, because `conventions.test.mjs` has 391 lines and would pass the new limit.
- `docs/process/code-conventions.md`, section "Short files of one kind": rule 1 says tests have their own limit, and a new rule (after rule 1) says a test file has at most 400 lines, how it is split and why the limit is double. The intro sentence names `testFileLengthErrors` among the checks.

Rules for every split:

- By scenario or by what is tested: one `describe` or one group of tests about one thing per file, never by line count. Each new file starts with the original's name and keeps its suffix: `workspace.route.home.test.tsx`, `review.wait.test.mjs`, `index.routes.int.test.ts`, `create-company.slug.e2e.ts`. The original name goes; no file keeps it unless a part is clearly the "main" one.
- Test bodies move unchanged (`git diff -M --color-moved` shows moved lines plus imports and the support file's exports). No assertion, title, `@id`, `describe` name, `beforeEach` or fixture value changes.
- Setup two or more of the new files use (fakes, API handlers, render helpers, fixtures) goes to one support file beside them, `<original>.test-support.<ext>` (`workspace.route.test-support.tsx`, `review.test-support.mjs`), never copied. It is code: at most 200 lines, a `.tsx` exports one component, and it counts toward the folder's 8 code files. When it does not fit, it is split by what it holds, or goes to a `test-support/` folder beside the tests (as `scripts/work/test-support/`). Setup only one file uses stays in that file.
- A helper that already exists in a shared place (`scripts/work/test-support/`, `modules/_core/src/app/web/_shared/testing/`) is imported from there, not moved.
- Hooks and module-level state (`vi.mock`, `beforeEach`, `afterEach`, `test.use({ locale })`, MSW server setup) are repeated in each new file that needs them: they are per-file in vitest and Playwright. They are configuration, not shared setup, so repeating them is not copying.
- dependency-cruiser: `no-tests-in-production` adds `\.test-support\.tsx?$` to its `to.path` and its `from.pathNot`, so production code cannot import a support file. `.mjs` support files are not under dependency-cruiser (it scans `apps packages modules`).

Proof for every split, written by the implementer into its return and checked by the orchestrator before the commit:

- The full names of the tests (describe › test) of the original file, listed before the split, equal those of the new files after it, as sets, with the same count: `node --test --test-reporter=spec <files>`, `pnpm --filter <pkg> exec vitest list <files>` or `pnpm --filter <app> exec playwright test --list <files>`.
- The suite of the package still passes, and `pnpm check` is green.

Target layout (the implementer may adjust a group or a name if a better one says what it tests; each file ≤ 400 lines, each support file ≤ 200):

| File today (lines, tests)                                                                                   | After                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modules/_core/src/app/web/companies/workspace/workspace.route.test.tsx` (1011, 56)                         | `.home` (the company home), `.shell` (the company shell), `.language` (the language group of the user menu, the company language), `.user-menu` (the user menu of #279), `.about` («Sobre worKampo»); `workspace.route.test-support.tsx` with `workspaceApi`, `shellApi`, `openHome`, `openAccountMenu`, `languageApi`, `setCookie`, `held` as each is shared                                                                                        |
| `scripts/work/review/review.test.mjs` (859, 42)                                                             | by what `review` does: waiting (`--wait`, pending checks, review requests), the listing (threads, findings, fences, CodeQL alerts), skips and the plan limit, `--reply`/`--not-applicable`/`--dry-run` and argument errors; `review.test-support.mjs` (or `review/test-support/`) with `fakeIo`, `prResponses`, the fixtures and `reviewWith`                                                                                                        |
| `apps/api/src/index.int.test.ts` (851, 38)                                                                  | `index.routes.int.test.ts` («every API route», whole), `index.errors.int.test.ts` («every domain error status», «the error reference»), `index.versions.int.test.ts` («the version headers», «the client version in Sentry»); `index.test-support.ts` with `call`, `newSession`, `createCompany`, `answer`, `problem` and the Sentry spies as shared                                                                                                 |
| `scripts/work/verify/verify.test.mjs` (764, 37)                                                             | `verify.data.test.mjs` (`--fresh-data`, `--keep-data`), `verify.pull.test.mjs` (`--pull` and the mark), `verify.run.test.mjs` (`run`), `verify.test.mjs`'s remaining refusals and flags as `verify.folder.test.mjs`; `verify.test-support.mjs` with `verifyIo` and its helpers                                                                                                                                                                       |
| `modules/_core/src/app/web/access/sign-in/sign-in.route.test.tsx` (721, 40)                                 | `.code` (signing in with a code), `.session` (/login with a session), `.language` (choosing the language before signing in, the legal footer), split again by what is tested if `.language` passes 400; `sign-in.route.test-support.tsx` as shared                                                                                                                                                                                                   |
| `packages/ui/src/layout/app-shell/app-shell.test.tsx` (699, 43)                                             | `.navigation` (skip link, current item, side menu `92-6`), `.rail` (folding and floating, `92-7`, `196-1`), `.rows` (search and notifications, topbar, reading order, `313-1/2`, `196-2/3`), `.tooltips` (`92-9`, company link), `.account-button` (the card screen's account button, `313-3`); `app-shell.test-support.tsx` with `Shell`, `renderShell` and the shared helpers (two files if `Shell` and the helpers do not fit 200 lines together) |
| `scripts/work/start/start.test.mjs` (629, 27)                                                               | `start.branch.test.mjs` (slug, branch, ticket folder, again on an existing branch, dry run, push), `start.refinement.test.mjs` (the refinement check, `--refined-ok`), `start.reading.test.mjs` (`Read:` and `readingFor`); `start.test-support.mjs` with `startIo` and the shared helpers                                                                                                                                                           |
| `modules/_core/src/server/use-cases/companies/creation/create-company/create-company.int.test.ts` (591, 28) | by `describe`: `create-company.create.int.test.ts` (POST /api/companies), `create-company.twice.int.test.ts` (same slug or request twice), `create-company.rate-limit.int.test.ts`; `create-company.test-support.ts` with `post`, `newSession`, `expectProblem`, `count`, `shardRows`, `context` as shared. If «POST /api/companies» alone passes 400, it is split by what it checks                                                                 |
| `modules/_core/src/app/web/companies/creation/creation.route.test.tsx` (571, 32)                            | `.create` (creating a company), `.polished` (the polished creation screen); `creation.route.test-support.tsx` with `companiesApi` and the field helpers                                                                                                                                                                                                                                                                                              |
| `packages/ui/src/overlays/menu/menu.test.tsx` (495, 25)                                                     | `.account` (keyboard, header, busy items, page lock, side menu, link item), `.radio` (the radio group, forced colours), `.row` (row groups `279-1`, tooltips, header with avatar); each keeps its own render helper (`renderAccountMenu`, `renderLanguageMenu`, `renderRowMenu`)                                                                                                                                                                     |
| `scripts/deploy/deploy.test.mjs` (475, 30)                                                                  | `deploy.affected.test.mjs` (args, Workers affected, D1, builds, a real deploy, source maps), `deploy.stale.test.mjs` (stale, `--allow-stale`, E1-E4 outputs), `deploy.version.test.mjs` (E7, R8, R6); `deploy.test-support.mjs` with `fakeIo` and the shared helpers                                                                                                                                                                                 |
| `scripts/work/pr/pr.test.mjs` (425, 17)                                                                     | `pr.text.test.mjs` (`@wip`, title, body, progress comment), `pr.command.test.mjs` (the command: check, commit, push, again, dry run, the agents token, refusals); `pr.test-support.mjs` with `prIo` if both use it                                                                                                                                                                                                                                   |
| `apps/web/e2e/acceptance/create-company.e2e.ts` (403, 18 declared, 21 listed: the 90-5 loop gives 4)        | the `test-designer` (T1): `create-company.e2e.ts` keeps the form and the rules of the URL (`90-*`); `create-company.screen.e2e.ts` the screen of `166-*` and `328-*`; shared helpers in `create-company.test-support.ts`                                                                                                                                                                                                                             |

## Data model

None.

## API contracts

None.

## Migrations

None.

## Flags

None.

## Analytics events

None.

## Risks

- Files in the PR (CodeRabbit reviews at most 100; the person's rule of 2026-12-08: a PR over 100 files is split into tickets): about 73 at the high end of the layout above (each split: the original removed or changed, its new files and one support file; T1 3, T2 1, T3 7, T4 7, T5 6, T6 6, T7 5, T8 8, T9 5, T10 5, T11 4, T12 4, T13 5, T14 4, T15 3 more). `.work/` leaves no file in the final diff. If a split needs more files than planned, the orchestrator recounts before `pnpm work pr` and stops over 100.
- A test lost or changed in a move, and with it the cover of a control: the Security section of the issue; the name sets before and after are compared for every file, and the security pass reads the diff with moved-line detection.
- A new file the runner does not pick up: names keep the suffix, and the counts come from the runner, not from grep.
- Module-level state of vitest (`vi.mock`, MSW `server.listen`, fake timers) that a test relied on from an earlier `describe` in the same file: each new file runs alone in the proof, not only with the whole suite.
- A support file that grows past 200 lines or fills a folder: it fails `pnpm check` (rule 1, folder size), so the split shows at once.
- Hot spot: `scripts/conventions/` (T2, then T15) and `.dependency-cruiser.cjs` (T15) in sequence; each split touches only its own folder, so splits run in parallel within a wave.
- `scripts/deploy/**` is a critical path: its split is `max`, and `deploy.mjs` itself does not change.
- `create-company.e2e.ts` runs only in CI's e2e job and with `pnpm e2e`: the proof is `playwright test --list` and the CI e2e job of the PR.
