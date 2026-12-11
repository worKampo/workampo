---
status: superseded by ADR-0092
date: 2026-12-05
related: [13, 20, 23, 30, 40, 42, 52, 68, 82]
---

# ADR-0083: Pre-launch mode until the first real users

## Context

- worKampo has no real users until PRD #15 publishes the legal texts and asks to accept the terms ([vision](../../product/vision.md#mvp), PRD #10). Production serves nobody until then.
- The cycle of [ADR-0020](0020-ticket-lifecycle.md) and [ADR-0023](0023-branching-and-deployment.md) was designed for a product with users: every merge goes to staging, moment 3, production with the person's approval, an observation window and the close; and the traceability checks of [ADR-0042](0042-traceability.md) block the PR.
- Ticket #266 (size S, later M) showed the cost: a trailer in the wrong paragraph forced a force push with the ruleset turned off, a `/reopen-acceptance`, a close without a merge (#276), the PR title and body rewritten to pass `check:pr`, and a wait for an observation window on a production nobody uses. What found defects was automatic: CI, e2e and the CodeRabbit round (five real bugs among nine threads).
- After #268 the harness changes only from real problems; this is one.

## Considered options

1. **Keep the current cycle.** Safe, but every ticket pays for stops that protect users who do not exist yet.
2. **Everything locally, no PRs, one audit at the end.** Fast at first; defects pile on top of each other, the deploy to Cloudflare is untested until launch, code written by agents loses its gates, and one late audit of a whole MVP is shallow.
3. **A pre-launch mode**: keep what is automatic and catches defects, drop the stops that only make sense with users, and bring everything back before launch.

## Decision

Option 3. Until launch, worKampo runs in pre-launch mode:

1. **Stays as it is** (automatic, catches defects): pre-commit (gitleaks and `pnpm check`), CI on every PR (check, e2e, CodeQL), protected `master` with the person's approval (moment 2), the CodeRabbit round, the automatic staging deploy with its smoke, the acceptance hook and the protected scenarios, and the critical-zone rules of [ADR-0052](0052-living-specs-only-and-flow-by-size.md).
2. **Production by batches.** A merge deploys to staging only. Production deploys when the person launches the production job by hand: at least when each PRD closes, and always before launch. Moment 3 per ticket goes away; the person tries staging when they want to.
3. **A ticket closes when its staging deploy is green**, Worker or not: [ADR-0068](0068-close-tickets-without-a-release.md) extends to every ticket. No observation window per ticket; the window applies to each batch deploy to production, and a failure there is a new bug ticket.
4. **Traceability checks that warn.** In `check:pr`, the acceptance order (and its `Reopen:` trailer) and the `Ticket #N` and `PRD #N` lines of the PR body report a warning instead of failing. commitlint, the `Refs:` trailer and the branch name stay blocking: the close depends on them.
5. **Lighter review in S.** In an S ticket outside the critical zones, the reviewer subagent runs one round instead of up to three. M, L and critical zones do not change.
6. **Refinement without expiry.** `pnpm work start` no longer stops for a "Refinement" older than 14 days; it still stops when it is missing or followed by a `master` commit on a path the issue names.
7. **Exit.** The mode ends when the person decides to launch, and at the latest before the first real user. Before that, one L ticket audits the whole product: a security pass of the reviewer over all the code, the threat models of the critical zones checked again, dependency and secret scans, an accessibility pass over every screen and a restore test (PRD #17). Then every point above goes back to the cycle of ADR-0020 and ADR-0023, and this ADR gets an Update with the date.

Not chosen: several S tickets in one PR. commitlint accepts only the branch ticket in `Refs:`; small related changes already join an open ticket at refinement ([refinement](../../procedures/refinement.md#a-requested-change)).

## Consequences

- Good: fewer stops per ticket (no moment 3, no production approval per ticket, no observation wait; the person still approves each batch deploy), no force pushes for a trailer, and tickets close the day they merge.
- Bad: production lags behind staging, and a batch deploy carries many changes, harder to bisect. Staging's smoke and a production deploy at least per PRD keep the batch small.
- Bad: a warning can be ignored. The monthly review ([ADR-0040](../0040-process-metrics-and-monthly-review.md)) counts the warnings of the month.
- Tooling and docs, in one ticket: `cycle.md` and the Definition of Done, the production job by hand in the deploy workflow, the close in the staging job for every ticket, the two `check:pr` checks as warnings, the reviewer's cap in S, and the refinement age in `pnpm work start`.
