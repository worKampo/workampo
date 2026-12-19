# Procedure: design the interface

Design flow and every state of a change to the interface: accessibility (WCAG 2.2 AA) and SEO of public pages included. The orchestrator runs it; the review of the implemented interface is the UI pass of the [reviewer](../agents/reviewer.md). Rules: [ADR-0093](../adr/0093-agents-and-harness.md); design system: [docs/design](../design/README.md); who does it: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

- PRD cycle, P1: navigable prototype, recommended when the PRD brings new interface.
- **Closed before the ticket starts** (the person, 2026-12-19): the mockup and its text are closed by the product session when it refines the ticket, and the delivery session checks it before opening the session. The coder session does not rewrite the design while it builds: what it finds is noted and solved at the end, in one commit, and what the person approved is not asked again; it stops only if something not approved changes.
- Specify (step 2), in S, M and L, when the ticket touches the interface or public pages in a way a user can see: screens, components, visible texts or states (the refinement says whether it does; a change with no visible effect, such as a canonical URL, does not trigger it). Mandatory, whatever the size ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).
- **A new screen, pattern or component**: the orchestrator stops after the mockup and waits for the person's approval (asked of the delivery session, who takes it to the person: [sessions and folders](../process/cycle.md#sessions-and-folders)): it is [stop 6](../process/cycle.md#mandatory-stops) and nothing is implemented without it. In S the UI section goes in the issue like in M and L; a later change that contradicts the approved mockup is stop 1.
- **A text or a small visual adjustment** of an existing screen does not stop (the person, 2026-12-15; [ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)): the session still writes the UI section and its states, implements it and shows it in the [verification package](verify-package.md) with a before and after screenshot. If it turns out to need a new pattern or component, it is stop 6 again.
- **A mockup the issue already names as approved** by the person, with its path in the `prototype` and its commit ([prototype rules](#prototype-rules)), meets stop 6 for the changes it covers: the session does not redo it and does not ask the person about it. It uses it for the UI section of the issue and completes every missing state itself, with the patterns of the design system. It asks only when the mockup contradicts the change the issue describes, or what can be built (stop 1). A change of the same ticket that no approved mockup covers, such as a second screen, still goes through design and stop 6 (the person, 2026-12-05, ticket 287). The mockup is made and approved in the debate with the product session before the ticket is created ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).

Level `standard`; `max` for a new complete flow ([routing](../agents/routing.md)).

## Reads

Intent, examples, [docs/design](../design/README.md), and a screenshot of the current screen when an existing one changes.

## Produces

The UI section of the issue:

- Proposed interface change level (0–3) and the pattern it uses; the person confirms the level with the size.
- Flow, and every state: empty, loading, error, no permissions, long data/unicode, mobile.
- What opens or closes in the screen or component, and the effect of the [motion rule](../design/patterns.md#motion) each one takes (including what does not move); reduced motion moves nothing.
- A line «Detalles propuestos»: one or two low-cost details that save the user work or doubts (a copy button, a ready-written text, a notice of what comes next, a sensible default, colour that says something), each with its cost; the person chooses which go in ([cheap details](../design/patterns.md#cheap-details-high-value)). Colour on the screen follows [colour with meaning](../design/patterns.md#colour-with-meaning): a state is its [`StatusBadge`](../design/components.md#status-badge).
- From level 1 (a ticket that touches the interface, in every size), a mockup as HTML with all states (before and after when a screen changes), stored in the prototype outside the repo, by the [prototype rules](#prototype-rules). For a text or a small visual adjustment, the before and after screenshots of the verification package take its place.
- Level 3 adds the proposed pattern or component with its why, and a task for the change to `patterns.md` or `components.md`.

## The editing rule

How a screen saves is not designed screen by screen: it is applied ([ADR-0104](../adr/0104-how-editing-saves.md); the person, 2026-12-18, ticket 542). What exists is edited field by field, each change saved with its ✓ and a toast with «Deshacer»; creating is a form that ends in the save bar, opened clean, with the bar from the first change (a card screen of one step ends in its primary button); data that only make sense together are a group with its bar under it, and a datum of several parts a short dialog with «Guardar»; a change that affects others or loses data asks first; an image shown as an avatar is changed from that avatar; risky actions are one line of small buttons; what can be pressed looks pressable, and tooltips place themselves; never a save bar for a whole page in edit mode ([how it saves](../design/patterns.md#how-it-saves-by-screen)). The UI section names which case each field is, not a new way of saving. A screen that does not fit is an exception: the session stops and takes it to the person (stop 1), and if approved it goes into the ADR.

## Prototype rules

The `prototype` (logical name in `project.yaml`) holds every mockup. Its own `README.md` has the detail; these are the rules a ticket session needs (the person, 2026-12-16; ticket 308):

1. **One source with history**: the `prototype` is a private git repository on GitHub, and the exact version of a screen is a commit. What is not in the prototype does not count as design.
2. **One screen, one name**: a mockup edits the screen it changes, or creates a new one named after the screen, never after the ticket number nor with suffixes such as `-v2` or `-final`. Discarded variants are not kept: they stay in the history.
3. **Shared pieces**: the common shell and the components of `screens/shared/` (save bar, drawer, the field that saves itself, list…) are imported, never copied; a change is made once and every screen sees it.
4. **The state of each screen** is a label in `screens.json`: `boceto`, `planificada`, `refinada`, `aprobada`, `en curso` or `construida`. The product session keeps it as the board changes.
5. **An approved screen is cited with its commit**: the issue names it with its path and the commit (`screens/app/Members.dc.html @ a58476e`), so a later change cannot pass as approved. That is the reference the [approved mockup](#when) rule above reads. An issue that names an approved mockup without its commit gets it from the product session before the ticket starts.

Who pushes mockups to the prototype as the App is ticket 309, not this section.

## Never

- Leave a state undesigned.
- Accept later a change that contradicts the approved mockup: that is stop 1 ([cycle](../process/cycle.md#mandatory-stops)).
