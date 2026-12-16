# Procedure: slice a PRD

Slice the vision into PRDs (roadmap) and an approved PRD into tickets, in a debate with the person. The orchestrator runs it at `max` ([routing](../agents/routing.md)). Rules: [ADR-0094](../adr/0094-product-prds-and-order.md); who does it: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

- PRD cycle, step P2 Slice, before any ticket exists.
- Again when a ticket's test list turns out long: cut it finer.
- Again when a new issue has no PRD it fits: look for its PRD before creating it ([ADR-0094](../adr/0094-product-prds-and-order.md)); if none fits, slice a new one with this procedure. There are no standalone issues.
- Not in tickets born after their PRD's slicing: those are sized in [refinement](refinement.md).
- Not when a ticket's PR would pass 100 reviewable files: the ticket stays whole and is delivered in [several PRs](../process/cycle.md#several-prs-per-ticket) ([ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)).

## Reads

- The approved PRD (issue body), the [vision](../product/vision.md), the living specs of the touched domains ([domains](../../modules/_core/docs/README.md)), [learnings](../learnings.md).
- In later rounds, the person's objections.

## Produces

A ticket map in the PRD issue. Per ticket:

- Capability, value, dependencies, order.
- Size S/M/L with a one-line reason ([classification](../process/cycle.md#flow-by-size)). In the [no-customers mode](../process/cycle.md#no-customers-mode) the agent sets it, with the mode's classification (L only for a change to a critical rule or a migration that deletes, renames or transforms data; a feature with its table and its endpoint is M): the person's approval of the map does not wait on a size confirmation, and the person changes a size only if they disagree ([refinement](refinement.md#the-size-in-the-no-customers-mode)).
- Intent and final numbered Gherkin examples (E1, E2…).

Once the person approves the map, create each ticket in the map's order with `pnpm work issue create --parent <prd> --after <m>` (`--first` for the first), `m` being the ticket before it, and with its ["Refinement" comment](refinement.md#refinement-comment), so `pnpm work start` can check its age and its order ([work](work.md#start)).

Walking skeleton first; then slices by flow step, data variation, role or operation, ordered by value and risk. The order of the tickets is the order of the PRD's sub-issues in GitHub, and no ticket depends on one that comes after it.

## Technical PRD

A PRD of `area:platform` (code structure, the harness, the launch) has a short P1: problem, scope and order, with no user examples or prototype. Its P2 is the list of its tickets in order, each a chore or a product ticket that fits it, with size and "Done when". A technical PRD is created with the label `lane:technical`, which puts it in the technical lane: its own order and one ticket in progress beside the product lane ([work](work.md#lanes)); without it, it is in the product lane. The permanent PRDs, "Mantenimiento" and "Diferido técnico", have no P1 beyond their purpose and no order ([ADR-0094](../adr/0094-product-prds-and-order.md)).

## One PRD ahead

Slice PRDs one at a time, in the order of the chain. By the moment the implementation enters a PRD, the next one in the chain has its P1 and P2 done and its tickets in Ready; only then start slicing the one after it.

## Never

- Slice horizontally (one layer per ticket), map PRD requirements one to one to tickets, or use the user-story format.
- Propose a `chore` without saying why no vertical slice is possible.
