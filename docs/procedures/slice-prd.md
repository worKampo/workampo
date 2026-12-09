# Procedure: slice a PRD

Slice the vision into PRDs (roadmap) and an approved PRD into tickets, in a debate with the person. The orchestrator runs it at `max` ([routing](../agents/routing.md)). Rules: [ADR-0034](../adr/0034-prds-slicing-and-ticket-format.md); who does it: [ADR-0080](../adr/0080-agent-harness.md).

## When

- PRD cycle, step P2 Slice, before any ticket exists.
- Again when a ticket's test list turns out long: cut it finer.
- Again when a ticket's PR would pass 100 reviewable files (the estimate in [Tasks](plan-tasks.md#produces), or `pnpm work pr` refusing): cut it into tickets whose PRs have at most 100 each, every one closed by its own PR and staging smoke ([rule](../process/cycle.md#flow-by-size)).
- Not in standalone tickets: those are sized in [refinement](refinement.md).

## Reads

- The approved PRD (issue body), the [vision](../product/vision.md), the living specs of the touched domains ([domains](../../modules/_core/docs/README.md)), [learnings](../learnings.md).
- In later rounds, the person's objections.

## Produces

A ticket map in the PRD issue. Per ticket:

- Capability, value, dependencies, order.
- Size S/M/L with a one-line reason ([classification](../process/cycle.md#flow-by-size)).
- Intent and final numbered Gherkin examples (E1, E2…).

Once the person approves the map, create each ticket with its ["Refinement" comment](refinement.md#refinement-comment), so `pnpm work start` can check its age ([work](work.md#start)).

Walking skeleton first; then slices by flow step, data variation, role or operation, ordered by value and risk.

## Never

- Slice horizontally (one layer per ticket), map PRD requirements one to one to tickets, or use the user-story format.
- Propose a `chore` without saying why no vertical slice is possible.
