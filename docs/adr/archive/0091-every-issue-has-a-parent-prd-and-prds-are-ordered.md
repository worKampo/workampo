---
status: superseded by ADR-0094
date: 2026-12-10
related: [24, 34, 35, 37, 52, 80]
---

# ADR-0091: Every issue has a parent PRD, and PRDs are done in order

## Context

Until now an issue could live outside any PRD: a standalone `chore`, a bug, a note kept for later ([ADR-0035](0035-technical-work-and-bootstrap-prd.md), [refinement](../../procedures/refinement.md)). Those issues stayed in Ready for ever, because nothing ranked them against the PRDs, and the real order of the work lived in the coordinator's head and in the roadmap text of the vision, which nothing checked. The person (2026-12-10) asked that every issue have a parent PRD, that the PRDs be put in order, that each PRD have a logical order of tickets inside, that all the technical work (code reorganisation, harness improvements) come first, and that what is not important go to an independent PRD, deferred to the end.

## Decision

- **Every ticket and note has a parent PRD** (a sub-issue of it), whatever its type: feature, bug, chore or spike. There is no standalone ticket or note. A PRD is not a ticket and has no parent PRD: the chain of PRDs is the root. A note ("Pendiente de refinar", [refinement](../../procedures/refinement.md#firm-ticket-or-note)) is also a sub-issue of the PRD it would belong to, or of "Diferido técnico".
- **Three kinds of PRD**:
  - **Product PRD**: the one of [ADR-0034](0034-prds-slicing-and-ticket-format.md), with its P1 and examples.
  - **Technical PRD** (`area:platform`): code structure, the harness, the production launch. Its P1 is short: problem, scope and order, with no user examples; its P2 is the list of its tickets in order. Its tickets are chores or the product tickets that fit it.
  - **Permanent PRDs**, which have no order and are never closed: **Mantenimiento** takes what is urgent and cannot wait for any PRD (a failure in production, a finding of a review) and is done as soon as possible; **Diferido técnico** takes the technical items that are not important now and is the last one. At the end of the MVP each moves to the next milestone. Closing their last ticket does not close them, and their card is not moved to Done: it stays where it is ([lifecycle](../../process/cycle.md#prd-lifecycle)). The Definition of Ready asks of their issues no number, only «sin posición: PRD #n» ([definition of ready](../../process/definition-of-ready.md)).
- **Changes ADR-0035**: the case "Small standalone technical item → standalone `chore`" no longer exists. That item goes into the technical PRD it belongs to, or into "Diferido técnico". "Required by a feature" stays: tasks inside that ticket.
- **One order, one source that GitHub shows**:
  - **Between PRDs**: the chain of "blocked by" ([ADR-0034](0034-prds-slicing-and-ticket-format.md)). Consecutive PRDs of a milestone block each other, so the first open PRD of the chain is the one being done.
  - **Inside a PRD**: the order of its sub-issues, from top to bottom. The "Orden" section of the PRD body is a summary of it.
  - "Mantenimiento" and "Diferido técnico" have no order.
  - The vision's roadmap and the board's Ready column are mirrors of that chain, never another source ([ADR-0037](0037-roadmap-board-and-wip-limit.md)).
- **Refinement enforces the order**:
  - **One PRD ahead**: PRDs are sliced one at a time, in the order of the chain. By the moment implementation enters a PRD, the next one in the chain has its P1 and P2 done and its tickets in Ready; the slicing of the one after it starts only then, so the limit of one PRD in slicing holds.
  - **Every new ticket is placed in its position when it is created**, and its "Refinement" comment says it ("3 de 8 en PRD #381").
  - **No ticket depends on something that comes after it**: the later thing moves up or the tickets are reordered; a forward dependency is never left.
- **Urgent things do not wait**: a production failure or a review finding goes to "Mantenimiento" and does not follow the chain; the Release rules of [the cycle](../../process/cycle.md#loops) say how it is fixed.
- The tool that checks the order (`pnpm work start` out of order, `next`, `sub-issue --after`, `block --remove`, `issue create --parent`) is a separate ticket (#392); this ADR only fixes the rule.

## Consequences

- Nothing stays in Ready for ever without a place: each issue is in a PRD and in a position.
- Every PRD closed is a finished block; the roadmap reads from the chain, so an out-of-date vision is a documentation bug, not a second plan.
- A PRD with few tickets is allowed (a technical one may have two); a ticket that fits no PRD means a PRD is missing, and it is proposed before the ticket is created ([slicing](../../procedures/slice-prd.md#when)).
- Until #392 lands, the order is kept by the refinement and by the coordinator, not by a check.

## More information

Decided by the person on 2026-12-10 («quiero que todas tengan prd padre y ordenar prds para implementar», approved with «aplica todo» and «si, adelante»). The map applied to GitHub that day: PRD #379 → #380 → #381 → #71 → #11 → #382 → #16 → #17 → #14 → #15 → #383 in the MVP; #384 Mantenimiento and #390 Diferido técnico permanent.

Related: [ADR-0024](0024-vision-domains-prds-and-tickets.md), [ADR-0034](0034-prds-slicing-and-ticket-format.md), [ADR-0035](0035-technical-work-and-bootstrap-prd.md), [ADR-0037](0037-roadmap-board-and-wip-limit.md), [ADR-0052](0052-living-specs-only-and-flow-by-size.md), [ADR-0080](0080-agent-harness.md).
