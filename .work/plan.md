Ticket #281 · Branch: feature/281-modo-prelanzamiento-hasta-los-primeros

## Seams and sharing

No provider, no product code: only repo tooling (`scripts/`), one workflow and docs. No `modules/`, `packages/` or `apps/` change.

- `scripts/work/refinement-age.mjs` (+ its use in `scripts/work/start/start.mjs`): the 14-day reason goes away; the missing comment and the later `master` commit on a named path stay. `--refined-ok` keeps working for the later-commit reason.
- `scripts/checks/pr.mjs`, `pr-body.mjs`, `acceptance-order.mjs`: the runner already prints `warnings` without failing. Acceptance order reports everything it finds (mixed commits, missing or unused `Reopen:`, a failed read of the comments) as warnings. In "PR body and labels", the missing `Ticket #N` and `PRD #N` lines become warnings; the closing keyword and the `type:`/`area:` labels stay errors (see Risks). commitlint, `Refs:` and the branch name keep failing.
- `scripts/deploy/deploy.mjs`: `githubOutput` says when a run is current (the staleness check ran and passed), whether it deployed Workers or not, so the `stg` job can close after its smoke. Today `observe=none` only marks a current run with no Worker.
- `scripts/deploy/close-unobserved.mjs`: closes every open ticket of the merge's `Refs:` once the staging deploy and its smoke are green, Worker or not; the "a commit affected a Worker, it waits for its window" skip and the reads it needs (`masterTip`, `ticketCommits`, `affectsWorker`) go away. Comment text and marker name ADR-0083. The file keeps its name: it still closes tickets without an observation window.
- `scripts/observation/observation-check.mjs`: tickets are now closed before production, so `ticketAction` judges a closed ticket that has no verdict for that SHA (never closes or reopens it), and skips it once it has one. Open tickets keep today's logic. A "needs the person" verdict on a closed ticket says a failure is a new bug ticket (ADR-0083). The window still opens only for a prod deployment.
- `.github/workflows/deploy.yml`: `on` adds `workflow_dispatch`. `stg` runs only on `push`; its close step and the `board` token step move from `observe == 'none'` to `current == 'true'` (they come after the smoke, so a red smoke closes nothing). `prod` runs only on `workflow_dispatch` from `master`, without `needs: stg`; its first step checks that the `push` run of `deploy.yml` for `GITHUB_SHA` concluded `success` (`gh run list --workflow deploy.yml --commit "$GITHUB_SHA" --event push`, with `actions: read`), and fails otherwise: staging and its smoke stay the gate (ADR-0083 point 1), not only the person. The `supersede` job and `scripts/deploy/supersede.mjs` (+ test) are deleted, and the `deployed` output of `stg` with them: no push run waits for the prod approval any more. The `prod` Environment and its approval are not touched (GitHub settings, not the repo): the person launches the job and approves it, as today. `deploy-all.yml` stays as the recovery path (every Worker, no diff); the runbook says the batch deploy is `deploy.yml` by hand.
- Docs (orchestrator): ADR-0083 + index row; Updates in ADR-0020, ADR-0023, ADR-0068 and ADR-0042 (two checks warn); earlier mentions of `supersede` in ADRs stay as history; `cycle.md`, `definition-of-done.md`, `refinement.md`, `work.md#start`, `traceability.md#ci-checks`, `testing.md` (acceptance order), `runbooks/deploy.md` (manual prod, close on staging, window per batch), `orchestrator.md` and `cycle.md` (one reviewer subagent round in S; `MAX_ROUNDS` in `scripts/work/review.mjs` is CodeRabbit's and stays), `person-guide.md` (moment 3, monthly review counts the `check:pr` warnings), and whatever `grep` finds naming moment 3, the prod approval per merge, the 14 days or the observation window per ticket.

## Data model

None.

## API contracts

None.

## Migrations

None.

## Flags

No feature flag and no mode switch in config: each point is its own commit, so the exit ticket reverts them (`git revert`) and writes the Update in ADR-0083.

## Analytics events

None.

## Risks

- **The App cannot push `.github/workflows/`** ([learnings](../docs/learnings.md#general)): the workflow task is the last commit of Build; then the person pushes the branch with their account once (🧑), and the App pushes on top as usual.
- **`deploy.yml` cannot run before the merge** ([learnings](../docs/learnings.md#general)): the close step keeps a condition; the first merge after this is the proof (the ticket itself closes on staging). The manual prod job is proved by the person launching it once after the merge.
- **A closing keyword in the PR body still fails**: it would close the ticket at the merge, before its staging deploy, and leave the card. The labels feed the board and the monthly review. Read as outside "format of the title and body"; the coordinator's review confirms it.
- **The PR title is not checked by CI** (checked by hand, `traceability.md`): nothing to change in code; docs say it gives no block.
- **The observation window comments on closed tickets**: one comment per ticket of the batch; dedup by the same `observation-window:<sha>` marker, so the hourly run comments once.
- **Production lags**: the runbook says when to launch it (at least when a PRD closes, always before launch).
