# Procedure: design the interface

Design flow and every state of a change to the interface: accessibility (WCAG 2.2 AA) and SEO of public pages included. The orchestrator runs it; the review of the implemented interface is the UI pass of the [reviewer](../agents/reviewer.md). Rules: [ADR-0031](../adr/0031-ui-ux-designer.md); design system: [docs/design](../design/README.md); who does it: [ADR-0080](../adr/0080-agent-harness.md).

## When

- PRD cycle, P1: navigable prototype, recommended when the PRD brings new interface.
- Specify (step 2), in S, M and L, when the ticket touches the interface or public pages: screens, components, visible texts or states (the refinement says whether it does). Mandatory, whatever the size (the person, 2026-12-05).
- The orchestrator stops after the mockup and waits for the person's approval: it is [stop 6](../process/cycle.md#mandatory-stops) and nothing is implemented without it. In S the UI section goes in the issue like in M and L; a later change that contradicts the approved mockup is stop 1.

Level `standard`; `max` for a new complete flow ([routing](../agents/routing.md)).

## Reads

Intent, examples, [docs/design](../design/README.md), and a screenshot of the current screen when an existing one changes.

## Produces

The UI section of the issue:

- Proposed interface change level (0–3) and the pattern it uses; the person confirms the level with the size. In S the mockup is made at any level of change, because the approval is what is mandatory.
- Flow, and every state: empty, loading, error, no permissions, long data/unicode, mobile.
- From level 2, a mockup as HTML with all states (before and after when a screen changes), stored in the prototype outside the repo.
- Level 3 adds the proposed pattern or component with its why, and a task for the change to `patterns.md` or `components.md`.

## Never

- Leave a state undesigned.
- Accept later a change that contradicts the approved mockup: that is stop 1 ([cycle](../process/cycle.md#mandatory-stops)).
