# Procedure: `.work/PROGRESS.md`

Current state of the work in progress, so work can stop at any moment (machine, session or tool change) and resume. Why: [ADR-0016](../adr/0016-procedure-harness.md), [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md).

## Rules

- One per ticket, any size, at the root of its ticket folder.
- **Overwritten**: only the current step, no history (history is in git and the issue).
- The orchestrator updates it at every step up to Document (step 7), at the end of each wave and always before stopping. It is never committed: `.work/` is in `.gitignore` (the person, 2026-12-19, plan of that day), so there are no «start ticket», «progress», «plan the tasks», «mark the wave» or «remove temporaries» commits. When the progress is needed outside the folder (the session changes machine or folder), it goes in a comment on the issue or the PR.
- When the ticket folder changes ticket, `pnpm work start` and `pnpm work resume` remove what the ticket before left in `.work/` (note 618; [work](work.md#what-it-reads)).
- Never reaches a commit, like `.work/plan.md` and `.work/tasks.md` (CI still rejects a PR that carries any, [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).

## Where the state lives

Same format and always overwritten; only the place changes with the phase ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).

| Phase | Where |
|---|---|
| Steps 1-7 (up to Document) | `.work/PROGRESS.md` in the ticket folder |
| Pull request (step 8) | One **"Progress"** comment on the PR, edited by the orchestrator. `pnpm work pr` copies the folder's `.work/PROGRESS.md` there and removes the file; from then on `pnpm work progress <pr> --body-file <f>` edits the comment |
| Staging and Release (steps 9-10) | Issue comments |
| PRD cycle (P1-P3) | **"Progress"** comment on the PRD issue: a PRD has no branch ([ADR-0094](../adr/0094-product-prds-and-order.md)) |

## Reading order at session start

1. `AGENTS.md`
2. `.work/PROGRESS.md`, or the PR "Progress" comment if the branch has an open PR
3. The issue
4. `.work/tasks.md` and `.work/plan.md`, if they exist
5. The line ranges under "Read:", by the ticket's size and domains

Then continue from "Next". `pnpm work resume` prints this summary, and `pnpm work start` the ranges of step 5 ([work](work.md#start)).

## Format

```markdown
# Progress
PRD #12 · Ticket #15 invite-by-email · Branch: feature/15-invite-by-email
Step: Build › Implement · wave 2 of 3
Done in this step: T1, T2
In progress: T3, T4
Next: pnpm check after wave 2, then T5
Waiting for human: —
Open questions: —
Updated: 2026-11-10 10:42
```

The header line uses the [traceability](traceability.md) format (`PRD #n` and `Ticket #n` with a space).
