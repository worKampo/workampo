# Learnings

Short lessons that agents must not relearn. Why this file: [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

## Rules

- `AGENTS.md` makes agents read "General" and the section of each domain the ticket touches.
- Entry format, 1-3 lines: **when it applies** · **rule** · **why** · **link** (PR or issue).
- They enter when closing a ticket (proposed in the closing comment), when an error repeats, or after a postmortem. The agent adds the entry to the next PR it opens; the person sees it at moment 2. If none comes within a week, a small `docs:` PR.
- They leave when they become an automatic check (lint, test, CI) or a line of `AGENTS.md`.
- Limit about 100 lines: prune or convert. Pruned in the [monthly review](adr/0040-process-metrics-and-monthly-review.md).

## General

- Editing `.github/ISSUE_TEMPLATE` · it is excluded from Biome · Biome's Markdown formatter adds blank lines inside the front matter of issue templates, which breaks them · [PR #1](https://github.com/worKampo/workampo/pull/1), issue #6.
- Writing "D1" · it means the Cloudflare database unless it clearly cites ADR-0001; never auto-link it · avoids false links to the decision · [PR #26](https://github.com/worKampo/workampo/pull/26).
- Writing to D1 · write only what changed (skip a write when nothing changed), space out "last seen" stamps and counters that can be approximate (never the attempt counters of rate limits: count every attempt), store nothing that can be computed, delete in batches spread over time when needed (Workflow, [ADR-0056](adr/0056-async-work.md)); `db.batch()` counts as one query against the limit of 50 and is atomic, but saves no rows · the Free plan counts rows written (100,000 a day for the whole account, indexes included; [limits](platform.md#free-plan-limits-that-apply-now)) · [issue #250](https://github.com/worKampo/workampo/issues/250).
- Planning a migration or a backfill · stay within D1's free daily limit of 100,000 rows written for the whole account (staging and prod together; an `UPDATE` in a migration counts like a backfill, and each index the write touches adds a row): bring the structure changes already known (N#548's `version`, short codes, unit columns) in before the pilot, while prod has almost no data; design the backfill away (a column with a default, or nullable and understood by the code; a value that can be computed is filled when the row is touched anyway, not in a separate pass); one pass per table that writes all its new columns, and indexes that can wait after the fill; staging pays too (`reset-stg` rewrites every seed, and a backfill tried in staging is paid twice), so a large batch is tried locally or on a subset; at the pilot, decide Workers Paid with the rows really written per day, read in the D1 metrics of the Cloudflare dashboard, while the `paid-plan(...)` marks (`pnpm debt`) list what changes with it; the budget before running a backfill goes in N#556 · the person: «hay que coordinar bien los cambios para no consumir el limite de peticiones diarias con backfills», and on this text «Sí, déjalo escrito así» · [note 553](https://github.com/worKampo/workampo/issues/553).
- Bringing a PR branch up to date with `master` · merge `master` locally and push as the App; never GitHub's "Update branch" · that merge commit is authored by the bot or whoever clicks, the Author check rejects it, and with no force push the PR has to be rebuilt · [PR #58](https://github.com/worKampo/workampo/pull/58) → [PR #62](https://github.com/worKampo/workampo/pull/62).
- Writing a test that runs `git` in a temporary repo · drop every `GIT_*` variable from its environment · in a linked worktree the pre-commit hook exports `GIT_DIR` and `GIT_INDEX_FILE`, and the test wrote its commits into the real repository; a `git init` elsewhere re-initialised the shared repo as bare (`core.bare = true`), which broke the main folder · [PR #41](https://github.com/worKampo/workampo/pull/41), ticket 269.
- Working in another worktree · create it where it will stay; after `git worktree move`, run `pnpm install --force` · pnpm links point at the old path, and the pre-commit `pnpm check` cannot even start · [PR #41](https://github.com/worKampo/workampo/pull/41).
- Querying Sentry issues by `environment` · a 404 can mean the environment has never received an event, not a wrong org; retry without it before calling it an error · prod had sent no event and every observation window failed · [PR #38](https://github.com/worKampo/workampo/pull/38).
- Changing a step of a workflow · before the merge: a workflow whose `workflow_dispatch` is already on `master` runs from the branch with `gh workflow run <file> --ref <branch>` (a trigger added only on the branch cannot be started this way) (the observation window has a `dry_run` input); a `pull_request` workflow already runs on the PR; `deploy.yml` (push to `master`) cannot run before the merge, so give a new step a condition, and use `continue-on-error` only for a non-critical step (a comment, the board token); a mandatory step must keep failing the job · the board token was proved this way, and a wrong key showed up before reaching `master` · [PR #51](https://github.com/worKampo/workampo/pull/51).
- Piping a file into `gh` on the person's Windows · the PowerShell `gh` function does not pass the pipe, and `cmd /c` runs the global `gh` (another account); use `cmd /c "set GH_CONFIG_DIR=%USERPROFILE%\.config\gh-workampo&& gh … < file"` · a secret ended up with the wrong value, then a 403 · [PR #51](https://github.com/worKampo/workampo/pull/51).
- Adding a CI check · put it in `pnpm check:ci`, not in a workflow file; when a ticket must change `.github/workflows/`, commit it as usual and ask the person to push the branch with their own account, then open the PR as the App (nothing new is pushed, so GitHub does not ask for the permission) · the agents' App has no `workflows` permission and GitHub rejects the push · [PR #28](https://github.com/worKampo/workampo/pull/28), [PR #151](https://github.com/worKampo/workampo/pull/151).
- Checking that a path exists · a git-ignored file exists locally but not in CI, so the check treats it as missing · do not require ignored files · [PR #28](https://github.com/worKampo/workampo/pull/28).
- Deploying a Worker that serves another app's build (the API serves `apps/web/dist`) · build what it serves before `wrangler deploy` · the first stg deploy served an empty SPA · issue 116, [PR #117](https://github.com/worKampo/workampo/pull/117).
- Asking the person to type a secret in Windows PowerShell 5 · use `$secret = [System.Net.NetworkCredential]::new('', (Read-Host -AsSecureString 'Secret')).Password` and pass `$secret` on, so it is never echoed, never `Read-Host -MaskInput` · `-MaskInput` exists only in PowerShell 7; in 5 it fails and the secret was printed and pasted in chat, so it had to be rotated · ticket 96.
- Choosing an email for a test against WorkOS Staging · use a `*.test` domain, not `example.com` · WorkOS reserves `example.com` for SSO and answers `sso_required` · [PR #123](https://github.com/worKampo/workampo/pull/123).
- Writing a commit message with trailers (`Refs`, `Reopen`, `Co-Authored-By`) · put every trailer together in the one final paragraph · git reads trailers only from the last paragraph, so a `Reopen` above a separate `Co-Authored-By` paragraph is invisible to the Acceptance order check (commitlint reads `Refs` from the raw text and hides the problem) · ticket 96.
- Fixing a CodeQL "incomplete multi-character sanitization" alert · drop the regex that strips tags (for example split on `<` and keep what follows each `>`); cleaning the leftovers afterwards is not enough · CodeQL flags the stripping regex itself, so the first fix left the alert open · [PR #264](https://github.com/worKampo/workampo/pull/264).
- Writing a test that mounts the app with `renderApp` · call `warmAppBeforeAll()` (`_shared/testing/warm-app.ts`), never a longer `timeout` · under load, or in the pre-commit's cold `-staged` copy, the first visit to a lazy route and its texts ate the 5 s a find waits and the test failed alone · issue 560.
- Timing a commit in `modules/_core` · the pre-commit runs only the tests the staged files reach (Vitest `--changed`), the whole suite only for a shared test file (Vitest config, setup, `_shared/testing/`, a CSS file that tests read with `fs`) · a one-line screen change ran the whole core suite, 3 min a commit · issue 574.
- Writing files on Windows · line endings are LF; `.claude/hooks/lf.mjs` fixes what an agent's `Write` or `Edit` leaves in CRLF, and a staged file still in CRLF on disk sends the pre-commit to the copy of the staged files (it never rewrites the disk an editor may still hold, nor the index gitleaks scanned); `core.autocrlf=true` in the user's git config does not matter, since `eol=lf` in `.gitattributes` wins in every folder and the `-staged` copy · Biome and the repo checks read the disk and failed on CRLF three times in one ticket · issue 575.
- Committing · `pnpm work commit <type> <scope|-> "<subject>"`, never `git commit -m` (an acceptance change after `/reopen-acceptance`: `--reopen <comment-id>`) · it builds the trailers and checks the message before the pre-commit; a capital in the subject failed after minutes of tests and the whole pre-commit ran again · issue 576.
- Building a big ticket or a batch of notes · read the PR size `pnpm work commit` and `pnpm work progress` print, and cut at the end of the layer (or note) where it passes 80; never plan the PRs beforehand · T#73 planned about 75 files for its first PR, ended with 135–140 and rebuilt its branch twice, 2–3 h · issue 578.
- Building a ticket of any size · the session writes the code itself and compares each screen with the mockup before its commit (a text or small visual adjustment with no mockup: with its before and after screenshots); an `implementer` only for `[P]` tasks worth running in parallel or mechanical work · the subagent got no mockup nor `docs/design` and T#73's `ui` pass found 15 differences with the mockup · issue 582.
- Placing a new note or ticket · put it in the PRD that needs it first, before the first ticket that depends on it, with `area:harness` if it is about how we work; the permanent PRDs only when nothing consumes it · a note parked in a permanent PRD has no place in the order of the work that needs it · issue 585.

## access

—

## companies

- **A name a person types that must be unique** · normalize it with `personText` (trim, NFC) before the check and the stored key · otherwise «é» typed apart passes the unique rule beside the same name · [N#573](https://github.com/worKampo/workampo/issues/573)

## billing

—

## public-site

—
