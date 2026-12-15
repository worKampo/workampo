# Procedure: plan and tasks

Turn the approved examples into a technical plan and a task list that runs in waves. The orchestrator writes both; why: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

- Design (step 3), L and critical zones only: `.work/plan.md`, at `max` ([routing](../agents/routing.md)).
- Tasks (step 4), M and L: `.work/tasks.md`, after the [test designer](../agents/test-designer.md) is briefed, since its tests are the first wave.
- Not in S: the issue checklist holds the tasks.

## Reads

The issue (intent, approved examples, UI and Security sections), the living spec of the domain, the relevant ADRs and code paths, [learnings](../learnings.md); for `.work/tasks.md` in L, the `.work/plan.md`.

## Produces

- `.work/plan.md` from the [template](../process/templates/plan.md): seams and sharing (required by `pnpm plan:check`), data model, API contracts, migrations, flags, analytics events, risks. Only the technical items that follow from the UI and Security sections; it does not reopen the spec.
- `.work/tasks.md` from the [template](../process/templates/tasks.md), checked with `pnpm plan:check` and synced with `pnpm plan:sync` ([planning](planning.md)):
  - First wave: the failing tests (test designer).
  - `Touches`: exact paths or folders each task writes.
  - `Level` per [routing](../agents/routing.md), `max` in the "Always max" zones.
  - Hot spots in sequence; `[P]` only for tasks that do not depend on each other and do not share files ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).
  - Manual steps marked 🧑.
  - In its Notes, the PR size estimate: the files the PR will touch, adding up the `Touches`. Over 100 reviewable files, the ticket is delivered in [several PRs](../process/cycle.md#several-prs-per-ticket): the Notes say which waves go in each PR, each part working on its own with at most 100 ([rule](../process/cycle.md#flow-by-size)). The ticket is not split.

## Never

- Change the examples or the scope: a gap is stop 1 ([cycle](../process/cycle.md#mandatory-stops)).
- Write `.work/plan.md` in S or M.
