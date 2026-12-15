# Procedure: traceability formats

Exact formats so every piece can be navigated in both directions. Why: [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md).

## Identifiers

- Universal identifier: the GitHub issue number. PRD `#12`, ticket `#15`, task `#15/T3`. No other numbering.
- In text, **with a space**: `PRD #12`, `Ticket #15`. In trailers: `PRD: #12`, `Refs: #15`.
- Issue titles: PRDs carry the prefix `[PRD] Team`; tickets do not.
- **Never a closing keyword** (`close`, `fix`, `resolve` and their forms) before `#n` in commits, PR titles or PR bodies, not even in a sentence like "the stg run closes #54": GitHub closes the issue at the merge and its card stays put. The ticket is closed in Close, after the observation window ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)) or, in pre-launch mode, by the staging deploy ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)). Use `Refs:` and "ticket N". Once the PR is open, `gh pr view <n> --json closingIssuesReferences` must list none. CI rejects it in commits, PR bodies and PR titles, and the `pnpm work` verbs refuse it in issues and comments.

## Formats by piece

| Piece | Format |
|---|---|
| Ticket ↔ PRD | Native GitHub sub-issue |
| Branch | Created from `master` by `pnpm work start`, never with `gh issue develop` ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)); name matches `^(feature\|bugfix\|hotfix)/\d+-[a-z0-9-]+$`, e.g. `feature/15-invite-by-email` |
| Task commit | Conventional commit + trailers `Refs: #15` · `PRD: #12` · `Task: T3`, e.g. `feat(members): add POST /invitations` |
| Reopened acceptance commit | Also the trailer `Reopen: <comment-id>`, the id of the person's `/reopen-acceptance` comment on the issue ([testing](testing.md#acceptance-scenarios)) |
| PR title | Conventional commit; from the second PR of a ticket delivered in [several PRs](work.md#several-prs-per-ticket), it ends in ` (PR k)`, e.g. `feat(members): invite members by email (PR 2)` |
| PR body | `PRD #12` and `Ticket #15` (`PRD: none` if the ticket has no parent), and from the second PR of a ticket the line `PR k of the ticket` under them; filled by `pnpm work pr`, whose `## Summary` heading the summary file does not repeat. Same `type:` and `area:` labels as the ticket. "Plan", "Progress" and "Verification" are comments |
| Commit on `master` (squash) | One per PR: PR title + the PR number GitHub adds, e.g. `feat(members): invite members by email (#40)`; body with the trailers. A ticket of several PRs has one commit per PR, all with `Refs: #<ticket>` |
| Living spec | One tag per `Rule:`: `@wip(#n)` on the branch, `@issue(#n)` on `master` (last issue that changed it) ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)); a ticket with the label `pr:more` may keep its own `@wip(#n)` on `master` until its last PR ([ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)) |
| Example ↔ test | `@id:<domain>-<issue>-<n>` (e.g. `@id:companies-15-1`), assigned by `pnpm specs:ids`, cited by its test |
| ADR | Frontmatter `related: [12, 15]`, and `module: <id>` when it is about one module ([ADR index](../adr/README.md)) |
| Help and changelog | Frontmatter not visible to the user: `ticket: 15` |
| Migration | Header `-- ticket: #15` |
| Feature flag | Registry entry with `ticket: 15` |
| `.work/PROGRESS.md` / "Progress" comment | Header `PRD #12 · Ticket #15 · Branch: …` ([progress](progress.md)) |
| Deployment | Worker version message and Sentry release = commit SHA: `wrangler deploy --message "#40 a1b2c3d"` |
| Incident | `sev:*` issue: `Caused by #40` · `Fixed by #52` |

## Code comments

No ticket references (`git blame` → commit → PR → issue leads there). Exceptions: `TODO` always with its issue; `paid-plan(<decision>)` with its decision ([ADR-0056](../adr/0056-async-work.md)).

## Versions

No hand-written version constants: the version is the commit SHA; the `version` field of `package.json` is not used ([ADR-0059](../adr/0059-web-client-version.md)).

## CI checks

Run in CI on every PR (`.github/workflows/traceability.yml`) by `pnpm check:pr`, one script per check in [`scripts/checks/`](../../scripts/checks/pr.mjs). Locally they need the PR's environment variables, so they run in CI only. Its job, `check-pr`, is a required check of `master`.

| Check | Rule |
|---|---|
| Branch | Name matches the regex and the number is an open issue |
| Commits | commitlint: conventional commit and `Refs: #<ticket of the branch>` in every commit, and no other `Refs:` (the staging deploy closes every ticket a merge names: #46; in pre-launch mode, Worker or not). Every message of the range, merges and `fixup!` included, has no closing keyword before `#n` (commitlint skips those commits, GitHub does not) |
| PR body and labels | `Ticket #N` (and `PRD #N` if the ticket has a parent), a warning in pre-launch mode; `type:` and `area:` labels; no closing keyword before `#n` in the body nor in the title (`PR_TITLE`, or read with `PR_NUMBER`), Renovate PRs included |
| Size | `size:` label on the issue; `size:L` if the diff touches a level-1 path of [critical-paths](critical-paths.md); a level-2 path only warns that the reviewer's `security` pass is needed. A critical file whose diff changes only comments or blank lines does not count |
| Temporaries | No `@wip`, `.work/PROGRESS.md`, `.work/plan.md` or `.work/tasks.md` in what reaches `master`. While the branch's ticket carries `pr:more`, a living-spec line whose every `@wip(` is that ticket's own `@wip(#n)` passes; `.work/` never does |
| Examples | Every living-spec example has a test (by `@id`) and no test cites a missing example; CI then publishes the "Verification" comment |
| Acceptance order | In topological order, never by date: commits touching `e2e/acceptance/` come before the first code commit; a later one needs a `Reopen: <comment-id>` trailer naming an unused `/reopen-acceptance` comment by an admin user on the issue ([testing](testing.md#acceptance-scenarios)). A warning in pre-launch mode |
| Author | Every commit has the project's *noreply* email (see the [bootstrap](../process/bootstrap.md)) |
| Emails in the diff | None except the project's noreply and the test domains of [review](../process/review.md#no-entra) |
| `paid-plan` marks | Format `paid-plan(<ADR>)` |
| Migrations | A `.sql` already on `master` is not edited, deleted or renamed; the issue of a `-- contract: #M` header is closed as completed ([migrations](db-migrations.md)) |
| Duplicated `.tsx` | jscpd; warning only |

**Pre-launch mode** ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), until launch): Acceptance order and the `Ticket #N` and `PRD #N` lines of the PR body report a warning instead of failing. commitlint, `Refs:` and the branch name stay blocking, because the close depends on them; so do the closing keyword, in the body and in the title, which would close the ticket at the merge, before its staging deploy, and the `type:`/`area:` labels, which feed the board and the monthly review. The monthly review counts the month's warnings ([ADR-0040](../adr/0040-process-metrics-and-monthly-review.md)). At the mode's exit they fail again.

### Learned in practice

- **Renovate**: branches `renovate/*` and the Renovate App identity are excluded from the branch-name and author checks. Only while every commit is Renovate's: to update such a branch, use Renovate's own rebase, never a local merge, or the required `check-pr` blocks it.
- **Author check in squash merges**: GitHub sets the `master` commit author to whoever opened the PR, so the check looks at the PR's commits, not at the resulting `master` commit.
