---
status: accepted
date: 2026-12-07
related: [31, 66, 70]
---

# ADR-0085: Smaller radii, soft text fields with a bottom line, blue for work in progress and the new-version notice as a toast

## Context

[ADR-0066](0066-design-system.md) chose the reference visual language and fixed some values: 8 px controls, a 12 px radius for modals and other overlays, a 1 px border on the fields that changes colour on hover and focus, and its token set. The person tried these values in the `prototype` (ticket 313, 2026-12-06 and 2026-12-07) and decided to change them. This is a replacement of what ADR-0066 decided, not a clarification, so it is a new decision (the rule of [the ADR index](README.md)): the person approved this ADR on 2026-12-07 on the review of PR #322, after CodeRabbit pointed out that a dated note in ADR-0066 was not enough.

## Decision

Approved by the person on 2026-12-07. It replaces these points of ADR-0066; everything else in it stays.

1. **Radius scale**: controls 6 px (ADR-0066: 8), cards, dialogs and overlays 8 px (ADR-0066: 12), inner pieces and the skeleton 4 px (was 6), the phone's bottom sheet 12 px (was 16). Kbd, tags and pills do not change. In `tokens.css`, `--radius` is 6 px and `rounded-xl` is 8 px. The card screens' account button is 8 px, as in the `prototype` (the person, 2026-12-07).
2. **Text fields** (`Input`, `Select`, `InputGroup`): a soft fill and a 1 px `--field-line` on the four sides, the lightest grey that reaches 3:1 (WCAG 1.4.11) on white, the drawer and the page grey. Only the bottom border is picked out, at 2 px, on hover (`--field-hover-border`), on focus (`--ui`) and on error (`--neg`, which wins over both); a focused invalid field also takes the red on the four sides, so its focus shows. Disabled: no fill and a dashed border. This replaces the 1 px `--field-border` that changed colour, the focus fill and ring (`--field-focus`, `--shadow-focus`, `--focus-halo`) and the grey-on-white, white-on-grey alternation of fields and containers (`--field-bg-on-surface`) of ADR-0066 and its updates.
3. **Icon buttons**: on a screen with a mouse a secondary icon button has no border until hover or while its menu is open; on touch it always has it.
4. **Work in progress is blue**: every spinner and the app loader's bar are `--info` (7:1 on white and on the page grey), except inside the primary and danger buttons, where blue does not show and the spinner takes the text colour. The skeleton stays grey. This refines the rule of [ADR-0070](0070-colour-commercial-emphasis-and-marketing.md) that colour carries meaning: blue says "working".
5. **The new-version notice** is an ink toast with the reload icon and the text button «Recargar», not the blue floating banner; the banner has no `floating` variant any more.

## Consequences

- Good: a calmer, tighter look, decided on the `prototype` and checked against it at desktop, tablet and phone sizes.
- Good: fewer tokens for fields (one line colour, one bottom shadow per state) and one place for the focus mark.
- Bad: the light drawer's white fields wait for the drawer: a rule in `tokens.css` sets them when it exists.
- Bad: the values in `docs/design/` and the code changed together; any older text that says 12 px or 8 px for overlays and controls reads the new values now.
- Neutral: the sources of truth stay `tokens.css` and [`docs/design/`](../design/README.md).

## Updates

- 2026-12-12 (the person, ticket 349: «ya no me convence borde inferior para focus y error», and after comparing a line, a ring and a left bar: «Anillo»): the bottom line of focus and error is replaced by a ring around the whole field, with a 3 px halo outside it; hover changes only the frame. The soft fill now alternates with the background (`--surface` on the page and the drawer, the soft fill on a surface). See [components](../design/components.md#fields).
