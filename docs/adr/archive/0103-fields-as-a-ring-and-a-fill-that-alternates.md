---
status: superseded by ADR-0105
date: 2026-12-12
related: [66, 85]
---

# ADR-0103: Fields as a ring around the whole field, with a fill that alternates

## Context

[ADR-0085](0085-smaller-radii-and-softer-fields.md) point 2 gave the text fields a soft fill and a 1 px line on the four sides, with the bottom border picked out at 2 px on hover, on focus and on error, and it removed the alternation of the field fill with the surface it sits on. The person tried it in the `prototype` while designing ticket 349 (2026-12-12): «ya no me convence borde inferior para focus y error», and, after comparing a line, a ring and a left bar: «Anillo». The ring replaces what ADR-0085 decided for these states, so it is a new decision and not a note in ADR-0085 (the rule of [the ADR index](../README.md); CodeRabbit pointed it out on PR #535).

## Decision

The ring and the alternating fill were approved by the person on 2026-12-12 (ticket 349); the solid error halo of point 2 is an accessibility adjustment from the review of PR #535, confirmed by the person on 2026-12-17 («acepta ADR-0103 y halo sólido»). It replaces these parts of point 2 of ADR-0085; everything else in it stays (the radii, the 1 px `--field-line` on the four sides at 3:1, disabled with no fill and a dashed line, and points 1, 3, 4 and 5).

1. **Hover** changes only the frame, to `--field-hover-border`. There is no 2 px bottom border.
2. **Focus is a ring** around the whole field: the frame in `--ui` and a 3 px halo outside it (`--shadow-field-focus`). **Error** is the frame in `--neg`, which wins over hover and focus; with the focus, a solid 3 px halo in `--neg` (`--shadow-field-error-focus`), because the translucent `--neg-border` gave the halo only 1.5:1 and the focus must stay at 3:1 (WCAG 1.4.11). Both are shadows, so nothing moves; it is the same language as the focus of buttons and links.
3. **The fill alternates** with what the field sits on: `--field-bg` is `--surface` on the page and on the drawer (which now has the page's colour), and the soft fill `--field-soft` on a card, a dialog and a menu. This brings back the alternation that ADR-0085 removed, with the soft fill kept.

## Consequences

- Good: one visual language for the focus of fields, buttons and links, and an error that is still readable when the field is focused.
- Good: the drawer, the page and the fields follow the same rule in light and dark.
- Bad: ADR-0085's text about the bottom line is out of date; its dated Update names the replaced points.
- Neutral: the sources of truth stay `tokens.css` and [`docs/design/components.md`](../../design/components.md#fields).
