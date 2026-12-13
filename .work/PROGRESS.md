# Progress

PRD #380 · Ticket #450 dos-carriles-de-tickets-en-paralelo · Branch: feature/450-dos-carriles-de-tickets-en-paralelo
Step: Define › Tasks (done: end-of-Tasks cut)
Done in this step: closed PRD #379 Estructura del código (all its tickets closed) and moved its card to Done; started out of order (the Refinement asks for it: PRD #380 was blocked only by PRD #379); Discover and Specify: no examples (chore, the issue's "Done when" is the spec); `.work/tasks.md` with the design decisions 1–13 in its Notes; T1: 77 failing tests (`itFails` from `scripts/work/test-support/it-fails.mjs`, since node:test has no working `it.fails`: each turns into `test` when its code lands; `lanes.test.mjs` loads `./lanes.mjs` through a variable path so knip passes until T2 makes it a static import); reviewer spec pass: no blockers, its findings applied to `.work/tasks.md` (Touches, T8 moved to wave 2, notes on "in progress", cross-lane blockers and ports)
In progress: —
Next: Build, new session at max: `pnpm work resume 450`, then wave 2 (T2 [P] T8) of `.work/tasks.md`. Hand-off notes from the test designer: names it chose for the code: `lanes.mjs` exports `LANES`, `laneOfPrd(prd)`, `readFolders(io, { config })` → `[{ name, dir, branch, ticket }]`, `chooseFolder(folders, { branch, from })`; `workspace.mjs` exports `TICKET_FOLDERS`; `ticket-folder.mjs` exports `copyLocalSettings(io, { dir, main })`; fakes read an occupant with `gh issue view <n>`, its PRD with `gh api repos/R/issues/<n>/parent`, the current folder with `git rev-parse --show-toplevel` (adapt `foldersOf` / `twoFoldersIo` in `two-folders.test-support.mjs` if T2 reads otherwise). Existing tests T5/T6 must update: `status.test.mjs` KEYS (add `lane`, allow `folders`), `verify.pull.test.mjs` mark name `workampo-check.json` → per port, `verify.run.test.mjs` credential-env test (set `WORKAMPO_API_PORT` only on slot 1, or update it)
Waiting for human: —
Open questions: —
Updated: 2026-12-13 21:05
