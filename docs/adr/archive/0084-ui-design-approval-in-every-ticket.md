---
status: superseded by ADR-0092
date: 2026-12-05
related: [20, 31, 52, 80]
---

# ADR-0084: Every ticket that touches the UI gets a mockup and the person's approval

## Context

- [ADR-0052](0052-living-specs-only-and-flow-by-size.md) made the UI design a Specify step only for M and L, and said size does not change how many times it is the person's turn. [ADR-0031](../0031-ui-ux-designer.md) said a level-1 change (a field, a column, a text, a state) is approved by description, with no mockup.
- Ticket #266 (size S) added a line with the version to the user menu. The person saw nothing before it was implemented and did not like it.
- The person chose (2026-12-05) that the mockup is made in the ticket's session, not in the refinement.

## Considered options

1. **Keep it as it is**: S and level-1 changes reach the person only at moment 2, on the real screen. Cheap, but the dislike comes after the work.
2. **The mockup in the refinement**: the person sees it before the ticket is Ready. It front-loads design for tickets that may wait weeks, and refinement cannot always tell the final screen.
3. **The mockup in the ticket's session, with a mandatory stop**: the ticket's session designs the change with a mockup and waits for the person's approval before implementing, in every size.

## Decision

Option 3.

1. Every ticket that touches the interface (screens, components, visible texts, states), of any size and any level from 1, goes through [design UI](../../procedures/design-ui.md) in Specify, with a mockup of the changed state, and stops until the person approves it. A change with no visible effect does not trigger it.
2. That approval is a sixth mandatory stop of [ADR-0020](0020-ticket-lifecycle.md): nothing is implemented without it, and a later change that contradicts the approved mockup is stop 1.
3. The refinement says whether the ticket touches the UI ("Toca la UI" line of the "Refinement" comment and of the Definition of Ready); it does not make the mockup.
4. The flow of S includes the step; the `ui` pass of the reviewer follows whenever the ticket designed its interface.

Replaces only: the "M and L" limit and the "skipped with the reason" option of the UI design in ADR-0052 and ADR-0031, and the "no mockup" of level 1 in ADR-0031. Everything else in both stays.

## Updates

- 2026-12-05 (the person, ticket 287): a mockup that the issue names as approved by the person, with its path in the `prototype`, meets stop 6 for the changes it covers. The mockup is often made and approved in the debate with the coordinator before the ticket exists (`screens/user-menu.html` for #279, `screens/card-screens.html` for #280), and the session redoing it would stop the person for something already approved. The session uses that mockup for the UI section of the issue, completes the missing states itself with the patterns of the design system, and asks only when the mockup contradicts the change the issue describes, or what can be built (stop 1). The stop stays for changes no mockup covers. The "Toca la UI" line of the "Refinement" and of the Definition of Ready also says "mockup aprobado: <ruta>" when there is one. See [design-ui](../../procedures/design-ui.md#when).

## Consequences

- Good: the person sees a visible change before it exists, in S too.
- Bad: one more turn of the person in S tickets that touch the UI, against ADR-0052's "the person intervenes the same in all sizes". Accepted: the person asked for it.
- Docs, in one ticket (#277): `cycle.md`, `orchestrator.md`, `design-ui.md`, `refinement.md`, the Definition of Ready, the glossary and the text `pnpm work start` writes for S.
