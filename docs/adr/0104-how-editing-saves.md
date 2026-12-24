---
status: accepted
date: 2026-12-18
related: [66, 103]
---

# ADR-0104: How editing saves: field by field, the save bar only to create or for a group, an image from its avatar, and risky actions as one line

## Context

Until now each screen chose how it saved. The `prototype` mixed three ways: field by field (Ajustes, Página pública, Mi cuenta, the backoffice's account, the name and type of a unit), all together with the bar «Cambios sin guardar» (an animal's record, Ajustes de Ganado), and fields that neither saved nor gave any sign (a unit's area, REGA and tags). Ticket 453 (2026-12-16) had fixed that a record saves everything together with the bar; the next screens reopened the question one by one.

The person, 2026-12-18, in [ticket 542](https://github.com/worKampo/workampo/issues/542) of PRD 381, after seeing the inventory of every screen of the prototype that edits: «creo que debemos hacer todo lo necesario para que este tema quede claro de una vez y registrado en algun lugar para que no queden dudas»; «mi deseo personal es que las fichas y cualquier formulario de edicion tengan este tipo de edicion rapida»; «la idea es que el user tenga claridad de como funciona todo en todo momento y que los agentes tambien tengan las reglas claras y no las cambien cada vez que tocan algo». The person approved the rule with «si, fija la regla», and, on images: «este tema de cambiar imagen desde avatar debe aplicarse a todos los casos similares».

## Decision

One rule of editing for every form of the app and the backoffice, not only records: records, settings pages, Mi cuenta, dialogs and panels. It replaces the rule of ticket 453 that a record saves all together with the save bar; the pieces ticket 453 built (`AutoField`, `DataField`, `EditSurface`, `SaveBar` and the panel's type) stay.

1. **Editing what already exists goes field by field**, in a record, a settings page or any editing screen:
   - a text is the field that saves itself: the pencil on hover, `Enter` `Esc` once it changes, a ✓ when saved;
   - a select, a date, a checkbox, a switch or a segmented control saves when it changes, with the same ✓;
   - each change shows a toast with «Deshacer», except what cannot be undone.
2. **Creating something new** is a form that ends in the save bar, with «Cancelar» and its button («Crear unidad», «Invitar»): nothing is saved or updated at once until it is pressed, because the new thing does not exist until then. In a side panel the bar is the panel's foot; on a page it stays fixed at the bottom while scrolling, as wide as the form. It always opens clean and with no bar; the bar appears with the first change and its button can always be pressed: what is missing is marked on its own field and the focus goes there (never a disabled button, nor a bar that waits until everything is valid). «Cancelar» with something written asks «Seguir editando / Descartar». The exception: the card screens of one step (signing in, the access code, «Nueva empresa», accepting an invitation) end in their primary button, with no bar, because that button is the only thing done there.
3. **Data that only make sense together**, in edit mode, are a group: touching one of its fields shows the same save bar right under the group, as wide as the group, with «Cancelar» and «Guardar»; the other fields of the screen keep saving themselves. A datum of several parts (from–to dates, a holding period, an address) goes in a short dialog with its «Guardar». An error between fields goes on the field that has it and nothing is saved.
4. **A change that affects others or loses data** asks first in a dialog that says what changes: moving, deactivating, deleting, or changing a type whose new type has no place for fields already filled.
5. **Actions** (giving or removing an access, changing a role) happen at once with «Deshacer», as in ticket 413.
6. **Whoever can only view** sees text, with no borders and no pencil (`DataField`).

**The save bar is the piece of «all together», with two sizes**: the create form's, at its end (docked as the foot of a side panel), and a group's, right under it. There is never a bar for a whole page in edit mode, and a record never has one in its foot except when creating. A group, for example: in Ajustes de Ganado «Número de manejo» and «Nombre en pantalla» depend on each other («No usamos número de manejo» is not valid with the name by that number); both and their preview are one group, the preview changes at once and the group's bar saves or undoes both.

**An image is changed from its avatar.** Every image shown as an avatar (the company logo, a unit's image, and those to come, such as an animal's or a batch's photo) is changed by pressing that avatar, or by dropping an image on it; it is not repeated in a separate field. On hover the avatar shows a camera icon and the tooltip «Cambiar imagen»; when it already has one, a short menu offers «Cambiar imagen» and «Quitar imagen». It saves at once, with its toast and «Deshacer». An image that is not an avatar (the public page's share image, 1200 × 630) keeps its drop zone.

**Risky actions are one line, not a block.** Deactivating, deleting, removing, suspending, blocking, cancelling a plan or transferring the ownership go at the end of the page or the record as a single line of small red-bordered buttons («Desactivar Finca El Robledal…», «Eliminar empresa…»), with no card and no consequence text; transferring the ownership, which destroys nothing, goes with a normal border on the same line. Pressing one opens the confirmation dialog, which says what happens and holds the real button: the same two clicks as before. A page that exists only for that action («Eliminar mi cuenta») keeps its full text. (The person, 2026-12-18, on the danger-zone blocks: «quizas solo un boton o enlace diciendo que esta disponible esa accion y al hacer click si mostrar toda esa info y aceder a la opcion real»; approved with «si aplícalo y añádelo a T#542».)

**What can be pressed looks pressable, without hovering.** What does something or goes to another screen is a small bordered button (secondary, small); when it goes to another screen, with an arrow («Gestionar los accesos →»). What goes from a list to another screen sits under the list, as that button with a short text and an arrow, and its tooltip says what it opens: «Ver todo →» («Ver todo el historial de esta unidad»), «Gestionar →» («Gestionar los accesos en Equipo»). At the top right of a list stays only what acts on it right there (the «+» to add). Underline is only for a link inside a sentence. Never a text that looks like a grey note and is found only on hover. The name of something in a list, a tree or a table stays bold: the row already reads as what opens its record.

**One rule for tooltips.** Every icon-only control, and every button with a short text, has a tooltip; it says what it does or where it goes, in few words and in the same text as its accessible name (`aria-label`), and never holds something found only there. It shows on hover and on keyboard focus. It opens below and centred; when it does not fit it moves to the edge of the control towards the inside, or opens above; the screen, a side panel or a scrolling box never cuts it. In a row of segments it opens above, so it does not cover the row below. The `Tooltip` piece of `packages/ui` decides it by measuring the room, not each screen.

**The rule is applied, not debated.** A new screen follows it when it is built. A screen that does not fit is an exception the session takes to the person and, if approved, adds here. Changing the rule needs another ADR with the person's approval.

**The code enforces it**: inside a `record` or `settings` [edit surface](../design/components.md#edit-surface), a loose editing control (an `Input` or a `Select` without the wrapper that saves itself) warns in development and fails a test; a piece that saves itself inside a `form` does too. `SaveBar` has its two sizes, `form` and `group`; a `record` in edit mode has no bar in its foot. `TextLink` is only for inside a sentence; the rest is a small bordered `Button`. Closing a record asks «¿Descartar los cambios?» only while a group has changes or a text is changed and unsaved; the pieces report it to the surface.

## Updates

- 2026-12-24 (the person, [ticket 662](https://github.com/worKampo/workampo/issues/662): «yo creo debemos atacarlo, no seguir implementando cosas nsuevas y dejar este hueco», «o si hay una forma mas generica de implementarlo mejor», «en historial debe quedar como Undo registrado en historico»): **«Deshacer» is one operation of the server, not something each screen builds.** `POST /api/t/:slug/history/:id/undo` puts back the value the history entry keeps, as a normal edit: today's permissions, checks and limit of changes, and an entry of its own that points to the one it undid. The toast and the record of the company history use the same one.
  - Each history event of a module declares `undo`: from the toast and the history (a datum), only from the toast (an access), or nowhere, with why; without it `pnpm check` fails. A screen saves a datum through one common piece, which puts «Deshacer» by itself; `pnpm check` fails if it takes the control from the design system instead.
  - Only the last change of each datum can be undone, whoever made it, with no time limit and no question first; where it cannot be, there is no button and no reason («no hay necesidad de ddecir que no se puede deshacer / se pone la opcion deshacer donde corresponde y ya»). «Last» means no later entry of that datum, not that the value is the same, and is checked in the same write: of two undos at once, one gets a 409.
  - The button of the record is not a risky action: «Deshacer» acts when pressed («ok solo en detalle»; on its look, «boton alineado a la derecha?», «no todo rojo?»).

## Consequences

- Good: the user always knows how what they touch is saved: changed means saved, with «Deshacer» to go back; a bar in view means it still has to be saved or cancelled.
- Good: agents have a fixed rule and a test that fails when a screen mixes two ways.
- Good: one piece for saving together, in two sizes, instead of a bar per screen; no danger-zone cards taking space on every page and record, while the dialog still explains before anything happens.
- Bad: each change is one request; a record edited in several fields makes several saves and several toasts, one replacing the other.
- Bad: what ticket 453 wrote about the save bar in a record is out of date; the design docs are rewritten with this rule ([patterns](../design/patterns.md#record-and-form-panels), [components](../design/components.md#field-that-saves-itself), [glossary](../glossary.md#record-ficha-form-panel-settings-page), [design-ui](../procedures/design-ui.md)).
- Neutral: applying the rule to screens not yet built in the app is each ticket's own work.
