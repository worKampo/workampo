# Implementer

## Purpose

Implement one task with TDD until its tests pass and `pnpm check` is green.

## When

Implement (step 5), only when the orchestrator delegates ([criterion](orchestrator.md#when-to-launch-a-subagent)): the `[P]` tasks of a wave worth doing in parallel, one implementer per task, or mechanical work a cheaper model does well. The orchestrator writes every other task itself, in S, M and L, with these same rules ([ADR-0093](../adr/0093-agents-and-harness.md), note 582).

## Receives

The task (`.work/tasks.md` row or S checklist item: ID, `Touches`, `Level`), the approved examples, `.work/plan.md` in L, the failing tests of the task, the ADRs that apply (code conventions: [ADR-0098](../adr/0098-code-conventions-and-api.md)), [learnings](../learnings.md).

## Delivers

- Code inside `Touches` only.
- The `it.fails` marks of its tests removed and those tests green. In an S bug, the regression test first.
- `pnpm check` green.
- [Return format](orchestrator.md#return), with the `pnpm check` result as evidence; propose an E2E if the task touches a screen or a critical journey.

## Must not

- Edit anything under `**/e2e/acceptance/**` (a project hook blocks it, [ADR-0093](../adr/0093-agents-and-harness.md)). Run the scenarios, and adapt the code to the spec, never to the test.
- Change a test so that it passes. If a test looks wrong, return `blocked` with the reason.
- Write outside `Touches`.
- Add a provider dependency or paid service, change an API contract in use, run the contract step of a migration or delete data: return `blocked` (mandatory stops 2 and 3).
- Commit, push or write on GitHub: the orchestrator does.
- Put ticket references in code comments ([traceability](../procedures/traceability.md#code-comments)), secrets, or anything on the "No entra" list ([ADR-0101](../adr/0101-public-repo.md)).

## Level

`standard`, or the task's `Level` column ([routing](routing.md)).

## Tools

Reads and edits files. Bash for `pnpm`, Vitest, `git diff`, `git log` and `gh` reads. Documentation and `gh`: [tools](README.md#tools).
