---
status: proposed
date: 2026-12-18
related: [66, 103]
---

# ADR-0104: How editing saves: field by field, an image from its avatar, and risky actions as one line

## Context

Until now each screen chose how it saved. The `prototype` mixed three ways: field by field (Ajustes, Página pública, Mi cuenta, the backoffice's account, the name and type of a unit), all together with the bar «Cambios sin guardar» (an animal's record, Ajustes de Ganado), and fields that neither saved nor gave any sign (a unit's area, REGA and tags). Ticket 453 (2026-12-16) had fixed that a record saves everything together with the bar; the next screens reopened the question one by one.

The person, 2026-12-18, in [ticket 542](https://github.com/worKampo/workampo/issues/542) of PRD 381, after seeing the inventory of every screen of the prototype that edits: «creo que debemos hacer todo lo necesario para que este tema quede claro de una vez y registrado en algun lugar para que no queden dudas»; «mi deseo personal es que las fichas y cualquier formulario de edicion tengan este tipo de edicion rapida»; «la idea es que el user tenga claridad de como funciona todo en todo momento y que los agentes tambien tengan las reglas claras y no las cambien cada vez que tocan algo». The person approved the rule with «si, fija la regla», and, on images: «este tema de cambiar imagen desde avatar debe aplicarse a todos los casos similares».

## Decision

One rule of editing for the whole app and the backoffice. It replaces the rule of ticket 453 that a record saves all together with the save bar; the pieces ticket 453 built (`AutoField`, `DataField`, `EditSurface` and the panel's type) stay.

1. **Editing what already exists goes field by field**, in a record, a settings page or any editing screen:
   - a text is the field that saves itself: the pencil on hover, `Enter` `Esc` once it changes, a ✓ when saved;
   - a select, a date, a checkbox, a switch or a segmented control saves when it changes, with the same ✓;
   - each change shows a toast with «Deshacer», except what cannot be undone.
2. **Creating something new** is a form with its button («Crear unidad», «Invitar»).
3. **Data that only make sense together** (from–to dates, a holding period, an address) are edited in a block or a short dialog with its «Guardar»; an error between fields goes on the field that has it and nothing is saved.
4. **A change that affects others or loses data** asks first in a dialog that says what changes: moving, deactivating, deleting, or changing a type whose new type has no place for fields already filled.
5. **Actions** (giving or removing an access, changing a role) happen at once with «Deshacer», as in ticket 413.
6. **Whoever can only view** sees text, with no borders and no pencil (`DataField`).

**There is no save bar «Cambios sin guardar»** on any screen. Settings that depend on each other (Ajustes de Ganado: «No usamos número de manejo» changes the name shown) also save each option when it changes, with the preview up to date and «Deshacer».

**An image is changed from its avatar.** Every image shown as an avatar (the company logo, a unit's image, and those to come, such as an animal's or a batch's photo) is changed by pressing that avatar, or by dropping an image on it; it is not repeated in a separate field. On hover the avatar shows a camera icon and the tooltip «Cambiar imagen»; when it already has one, a short menu offers «Cambiar imagen» and «Quitar imagen». It saves at once, with its toast and «Deshacer». An image that is not an avatar (the public page's share image, 1200 × 630) keeps its drop zone.

**Risky actions are one line, not a block.** Deactivating, deleting, removing, suspending, blocking, cancelling a plan or transferring the ownership go at the end of the page or the record as a single line of red text links («Desactivar Finca El Robledal…», «Eliminar empresa…»), with no card and no consequence text; transferring the ownership, which destroys nothing, goes in grey on the same line. Pressing one opens the confirmation dialog, which says what happens and holds the real button: the same two clicks as before. A page that exists only for that action («Eliminar mi cuenta») keeps its full text. (The person, 2026-12-18, on the danger-zone blocks: «quizas solo un boton o enlace diciendo que esta disponible esa accion y al hacer click si mostrar toda esa info y aceder a la opcion real»; approved with «si aplícalo y añádelo a T#542».)

**The rule is applied, not debated.** A new screen follows it when it is built. A screen that does not fit is an exception the session takes to the person and, if approved, adds here. Changing the rule needs another ADR with the person's approval.

**The code enforces it**: inside a `record` or `settings` [edit surface](../design/components.md#edit-surface), a loose editing control (an `Input` or a `Select` without the wrapper that saves itself) warns in development and fails a test; a piece that saves itself inside a `form` does too. Closing a record asks «¿Descartar los cambios?» only while a block is open or a text is changed and unsaved.

## Consequences

- Good: the user always knows how what they touch is saved: changed means saved, with «Deshacer» to go back; a «Guardar» in view means it still has to be pressed.
- Good: agents have a fixed rule and a test that fails when a screen mixes two ways.
- Good: no inverted bar and its two button variants to keep; no danger-zone cards taking space on every page and record, while the dialog still explains before anything happens.
- Bad: each change is one request; a record edited in several fields makes several saves and several toasts, one replacing the other.
- Bad: what ticket 453 wrote about the save bar in a record is out of date; the design docs are rewritten with this rule ([patterns](../design/patterns.md#record-and-form-panels), [components](../design/components.md#field-that-saves-itself), [glossary](../glossary.md#record-ficha-form-panel-settings-page), [design-ui](../procedures/design-ui.md)).
- Neutral: applying the rule to screens not yet built in the app is each ticket's own work.
