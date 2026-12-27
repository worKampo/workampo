# Procedure: design a screen

The design system: [docs/design](../design/README.md).

## Before the ticket

A new screen, pattern or component is designed in conversation with the person, in the `prototype`, and approved before the ticket is started. The ticket links it with its commit.

- Every state: empty, loading, error, no permission, long texts, phone.
- What opens or closes, and its effect ([motion](../design/patterns.md#motion)).
- One or two cheap details that save work to whoever uses it ([cheap details](../design/patterns.md#cheap-details-high-value)), and colour only when it says something ([colour with meaning](../design/patterns.md#colour-with-meaning)).
- Accessible (WCAG 2.2 AA), and with SEO if the page is public.

## While building

- What was approved is built as it is. A state the prototype does not have is completed with the patterns of the design system.
- A small text or visual adjustment needs no prototype.
- What the prototype does not answer is decided and marked ◆ in the diary ([AGENTS.md](../../AGENTS.md#a-ticket)).
- When the screen is ready it is looked at once beside the prototype, on a computer and on a phone, in light and dark:

```bash
pnpm dev --agent
pnpm prototype
pnpm screens 412 invitacion-caducada c/northwind/team screens/app/Members.dc.html
```

The pictures stay in `.work/412/screens/`. The route goes without the first slash, because Git Bash rewrites it.

## The editing rule

How a screen saves is not designed screen by screen: it is applied ([ADR-0104](../adr/0104-how-editing-saves.md); the person, 2026-12-18, ticket 542). What exists is edited field by field, each change saved with its ✓ and a toast with «Deshacer»; creating is a form that ends in the save bar, opened clean, with the bar from the first change (a card screen of one step ends in its primary button); data that only make sense together are a group with its bar under it, and a datum of several parts a short dialog with «Guardar»; a change that affects others or loses data asks first; an image shown as an avatar is changed from that avatar; risky actions are one line of small buttons; what can be pressed looks pressable, and tooltips place themselves; never a save bar for a whole page in edit mode ([how it saves](../design/patterns.md#how-it-saves-by-screen)). The ticket names which case each field is, not a new way of saving. A screen that does not fit is an exception: the person decides it while the ticket is prepared, and if approved it goes into the ADR.

## Prototype rules

The `prototype` (logical name in `project.yaml`) holds every mockup. Its own `README.md` has the detail; these are the rules a ticket needs (the person, 2026-12-16; ticket 308):

1. **One source with history**: the `prototype` is a private git repository on GitHub, and the exact version of a screen is a commit. What is not in the prototype does not count as design.
2. **One screen, one name**: a mockup edits the screen it changes, or creates a new one named after the screen, never after the ticket number nor with suffixes such as `-v2` or `-final`. Discarded variants are not kept: they stay in the history.
3. **Shared pieces**: the common shell and the components of `screens/shared/` (save bar, drawer, the field that saves itself, list…) are imported, never copied; a change is made once and every screen sees it.
4. **The state of each screen** is a label in `screens.json`: `boceto`, `planificada`, `refinada`, `aprobada`, `en curso` or `construida`.
5. **An approved screen is cited with its commit**: the issue names it with its path and the commit (`screens/app/Members.dc.html @ a58476e`), so a later change cannot pass as approved.
