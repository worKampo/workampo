# Components

This is the catalogue of global components, which live in `packages/ui` (ADR-0098). Before creating a component, look here and in `packages/ui`. Domain components compose these; a component born in one domain moves to `packages/ui` (or the app's `_shared/components/`) when a second domain needs it.

Each component adapts a shadcn/ui component (or is a small custom one) to the tokens in [tokens.css](../../packages/ui/src/styles/tokens.css). Sizes are desktop / touch (tablet and phone). Radii: 8 px controls, 12 px cards and overlays, 999 px pills; 4 px only for kbd and tags, 6 px for inner segments and skeletons, 16 px for the top corners of a phone bottom sheet.

General rules:

- Focus: every focusable element shows `:focus-visible` as a 2 px `--ui` outline, offset 2 px. Fields replace it with their own ring (below).
- Touch targets: 44 px on touch for buttons, fields and icon buttons. Smaller controls (chips 32, segments 28) still meet the WCAG 2.2 minimum of 24 px.
- Disabled: background `--muted`, text `--text-3`, `cursor: not-allowed`. Prefer `aria-disabled="true"` with a tooltip that explains why when the user would otherwise not know (for example "Read-only session").
- **Not built yet** (note 561, the person, 2026-12-19: «Sí, con las tuyas»): what this catalogue describes but `packages/ui` does not have yet, so an agent knows to build it from its spec, not to find it or make up another: Switch, Text area, Badge and [status badge](#status-badge), Kbd, Count, [progress](#progress-and-usage-bar), the dialog with fields as a bottom sheet on phone (`PlainDialog` is its first version, [dialog](#dialog)), the [command palette](#command-palette), the breadcrumb ([patterns](patterns.md#navigation)), and the secondary panel. The edited pill and the field's label exist inside `@workampo/ui/data` and `Field`. The first ticket that needs one builds it from its spec here, and removes it from this list.
- Selected states stay visible in forced-colours mode: the checked menu option, the selected row and the pager's current page get an outline (ticket 208); the navigation's current page keeps its edge mark, drawn as a border so it takes the system colour (ticket 215).

## Actions

### Buttons

shadcn `Button`. Height 36 / 44, small 32 / 40, padding 0 16 (small 0 12), radius 6, 13 px weight 500, gap 8 between icon and label.

| Variant | Look | shadcn variant | Use |
|---|---|---|---|
| Primary | `--ui` fill, `--on-ui` text; hover `--ui-hover` | `default` | The one main action of a view |
| Inverted | The primary on a dark surface: `--bg` fill, `--text` text; its secondary is the Secondary on a dark surface, a `--bg` border and text (the save bar's «Cancelar») | new `inverted`, its secondary `inverted-secondary` | Only on a dark surface (the [save bar](#save-bar), a dark band of the web); not a level of its own |
| Secondary | Transparent, 1 px `--border-hard`, `--text-1b`; hover border and text `--text` and a fill of `--text` at 7 % | `outline` | Other actions, Cancel |
| Ghost | Transparent, underlined `--text-1` | `link` | Only Discard on a light surface; in the «¿Descartar los cambios?» dialog it is Danger |
| Quiet | Transparent; hover a fill of `--text` at 10 % | `ghost` | Icon buttons in the chrome: sidebar, header, the title tools beside the `h1` and the `…` of a table row |
| Subtle | Transparent, 1 px transparent border; hover 1 px `--border-hard` and the 7 % fill like Secondary; on touch (no hover) always a soft 1 px `--border` | new `subtle` | Icon-only actions inside content: a list's toolbar, a card, a drawer, copying the error reference |
| Staff | `--warn-dot` fill, `--text` text | new `staff` | The primary of a [staff session](patterns.md#staff-session-d50)'s own actions, such as entering a company as support; the one filled exception to the rule below |
| Danger | `--neg` fill, `--on-neg` text | `destructive` | Final confirm of a destructive action |
| Danger outline | `--neg-border` border, `--neg` text; hover fills `--neg` | new `destructive-outline` | Small, only in the line of [risky actions](#risky-actions): it opens the confirm dialog of a destructive action, never the action itself |
| Icon-only | Square 32 / 44, any variant | `size="icon"` | Secondary page actions and row menus |

**Long labels** (ticket 412): a button whose label holds a name or an email («Seguir como ana.garcia@example.com») uses `size="long"`: the same 36 / 44 px while it fits in one line, and it grows, with its text centred, when it does not; it never cuts the label.

**Icon buttons** (ticket 313, the person, 2026-12-06): on a screen with a mouse a secondary icon button has no border and no background; the 1 px `--border-hard` shows on hover and while the menu it opens is open (`aria-expanded`). On tablet and phone, with no hover, it always has the border. The Filters button follows the same rule while no filter is active. The `subtle` variant shows the same border while its menu is open.

- **Hover has no colour, and pressing sinks** (ticket 543, the person, 2026-12-18): buttons stay monochrome, so the Secondary and the Quiet button fill with a tone of ink on hover (7 % and 10 %); the Primary, Danger and Staff keep their own hover, and the red of the Danger outline is a colour with a meaning. Every enabled, not busy button sinks when pressed (`translateY(1px) scale(.97)`, 80 ms); with reduced motion it does not move.
- Icon-only buttons always have `aria-label` and a tooltip with the same text.
- A button that cannot act now but has to say why is `aria-disabled`, not `disabled` (ticket 413): `--text-3`, still in the tab order, with the reason in its tooltip, which a tap opens on touch.
- One primary per view. Discard (drop unsaved edits) is not Cancel (close without acting).
- A link that navigates is an `<a>` styled as a button, never a button inside a link.
- What can be pressed looks pressable without hovering ([patterns](patterns.md#record-and-form-panels); ticket 542): an action or a way to another screen with a text is a small Secondary; when it goes to another screen its text ends in an arrow («Gestionar los accesos →», «Ver todo →» under a list, with its full text in the tooltip). `TextLink`, underlined, is only for a link inside a sentence; a loose `<a>` that looks like text or a grey note does not pass the review.
- Busy (`aria-busy`): the button keeps its variant colours and its focus, with a 16 px spinner before the label and `cursor: progress`; it never fades (`opacity`), which reads as disabled. The spinner is `--info` (blue says «working», [patterns](patterns.md#feedback-and-status-colour)), except in the primary and danger buttons, where blue does not show on ink or red: there it takes the text colour. The spinner does not turn with reduced motion; an exception the [motion rule](patterns.md#motion) keeps. A second press is ignored by the caller, not by disabling the button (ticket 208).

**Which button** (the person, 2026-12-17: «sí a las dos»), by weight, for the app, the backoffice and the web:

1. **Primary**: the action of the view's task, one per view. On a dark surface (the save bar) it is inverted, still the primary.
2. **Secondary** (border): every other action with a text, such as «Cancelar», «Renovar enlace» or «Ver todo →»; **Danger outline**, small, for a risky action of the [risky actions](#risky-actions) line, which opens its confirm; **Danger** for that final confirm.
3. **Subtle** (border on hover): an icon-only action inside content.
4. **Quiet** (background on hover): an icon-only action in the chrome, the title tools beside the `h1` (copy link and help) and the `…` of a table row.
5. **Ghost** (underlined): only «Descartar» on a light surface (on a dark one, the inverted secondary; in its confirm dialog, Danger).

There is no button with a mid-tone fill: that tone marks a state (a chosen stat, a checked segment), never an action, so it does not compete with the primary and the secondary. The one exception is **Staff** (`--warn-dot` fill, the person, 2026-12-17: «Excepción de soporte»): the primary of a staff session's own actions, such as entering a company as support, so that a staff action never looks like the company's own.

**Icon or text** (the person, 2026-12-17: «lo de los iconos aplica a todo, icono cuando se pueda y texto si no es intuitivo»), for the app and the backoffice:

- **Icon only**, with its tooltip and `aria-label`, when the icon is understood alone and destroys nothing: print, export or download, filters, views, more options, close, copy.
- **Text** (with or without an icon) for what an icon alone would not say, such as the verbs of a page («Invitar», «Renovar enlace»), and for every destructive action.
- In a menu every item has an icon and a text.
- In a bar, the actions with a text come first and the icon-only ones last, after a separator line.

### Risky actions

`RiskyActions` and `RiskyAction` in `packages/ui` (actions family; ticket 542, mockup `prototype` `.danger-acts` in `screens/shared/ds.css` @ 87cb03c, used by Cuenta, Facturación, Equipo, Configuración de Empresa (`screens/app/SettingsGeneral.dc.html` @ d4ed37a), the unit record (`screens/app/Structure.dc.html` @ 5ac8b6c) and the backoffice's Empresas, Usuarios and Equipo). The one line of risky actions at the end of a page or a record ([destructive actions](patterns.md#destructive-actions); [ADR-0104](../adr/0104-how-editing-saves.md)): no card, no title, no consequence text. `RiskyActions` is a `group` named «Acciones de riesgo» (its `label`), with a 1 px `--border` line above it and 12 px of padding; its buttons wrap, 8 px apart. Each `RiskyAction` is a small [button](#buttons): Danger outline (`tone="danger"`, the default) or Secondary (`tone="neutral"`, for transferring the ownership, which destroys nothing). It opens its confirmation dialog (`aria-haspopup="dialog"`), which says what happens and holds the real button; its text names the action and the object, with an ellipsis («Desactivar Finca El Robledal…», «Transferir la propiedad…»). Not drawn for whoever cannot do them. A page that exists only for that action («Eliminar mi cuenta», reached from Cuenta by a small Secondary with an arrow, `screens/app/Account.dc.html` @ f8abe46) keeps its full text.

- **E7 of ticket 542, a risky action is a button that opens its dialog.** At the end of the record of a unit, whoever can deactivate it sees only the small red-bordered button «Desactivar Finca El Robledal…», with no block or explanation; pressing it opens the dialog that says what happens, with «Cancelar» and «Desactivar».

### Pill link

Custom (`PillLink` in `packages/ui/src/actions/`; ticket 770, `prototype` `.home-role` in `screens/app/AppHome.dc.html`). A quiet link that says a fact of the person and leads to its explanation: the role under the greeting of a [home](patterns.md#home). Text 12/18 `--text-1` with its icon before it in `--text-2`, padding 2 × 10, fully round, 1 px `--border` on `--surface`; on hover the border is `--border-hard` and the text `--text`. Its tooltip (`tip`) says where it goes. A long text wraps inside the pill. On touch the area that answers is 44 px tall and the pill looks the same. Not a badge, which is not pressed, nor a button, which does something.

### Status line

Custom (`StatusLine` in `packages/ui/src/content/`; ticket 361, `prototype` `screens/app/AppHome.dc.html`). How things are, in one line under the role of a [home](patterns.md#home): an 8 px dot (`info`, something to do; `positive`, all in order) and a 13 px text. With `onPress` it is a button with an arrow at its end, underlined on hover; without it, plain text. The dot is decoration: the text says it all.

### Steps band

Custom (`StepsBand` and `StepCard` in `packages/ui/src/content/`; ticket 361, `prototype` `screens/app/AppHome.dc.html`). The [first steps](patterns.md#home) of something new: a band in `--info-bg` with an `--info-border` line and one card per step, in one column on a phone and three from a tablet up, never stretched to fill the row.

- **Title**: a button (`aria-expanded`) with a chevron beside the text that folds and unfolds the band with `--motion-section`, as a menu section; folded, only its line is left. What is folded is `inert`.
- **Progress**: at the end of that line, one segment per step and no text: green done, blue the next, grey the later ones. «1 de 2 hechos» is its tooltip, which also opens by keyboard, and its accessible name.
- **Card**: title, text, its small buttons and, under them, the time. At its top right a big number, blue the next (with a 3 px blue edge on top) and grey the later ones; done, a green check, and «Hecho» in place of the buttons and the time. The number is decoration: a screen reader hears `position` («Paso 1 de 2, siguiente»).

### Copy button

Custom (`CopyButton` in `packages/ui/src/actions/`; the person, 2026-12-09, ticket 359). The one way the product copies a link or a text, so every copy looks and answers the same: a `quiet` icon-only button beside what it copies (the error reference takes `subtle`), with its `aria-label` and tooltip «Copiar enlace» (or what it copies). `icon`: the chain, `link`, for a URL; two sheets, `data`, for a datum (an email, a code, an ear tag). `onHover`: hidden until the pointer is on its line or the keyboard reaches it, always in sight on touch; hidden it keeps its room, so the text does not move. `CopyLine` is a line of a record with its datum and that button at its right; with `link`, an address that is there to be copied (the company's, in its home), its button is the chain and always in sight. When each goes: [copying](patterns.md#copying). It only reports the press; the app copies with `useCopy` and answers with a toast. Its tooltip loads on the first pointer or focus over it, as the segmented control's (ticket 304), with no load from a touch pointer, and a press in progress is never lost when it arrives (`DeferredTooltip` in `packages/ui/src/overlays/`).

- **E1 copied.** The text goes to the clipboard and a success toast says so: «Enlace copiado» for a link, «Copiado» or the caller's text for anything else.
- **E2 refused.** When the browser has no clipboard or refuses it, the toast is an error with the text itself, «No se ha podido copiar. Selecciónalo y cópialo a mano: …», to copy by hand.
- Where it goes: by the title of what is on screen ([title tools](#page)), beside an address that is shown (the company's, its public page's), and beside the other things that are copied (an invitation's link, an email, a code). Never in a table nor in a row's menu, which would copy what is not on screen yet, and never twice for the same thing (the person, 2026-12-09).

## Forms

### Fields

shadcn `Input`, `Select`, `Textarea`, `InputGroup`, `Label`.

| Part | Spec |
|---|---|
| Label | Above the field, 12/16 weight 500 `--text-1`, gap 6 |
| Input, select | 36 / 44, padding 0 12, radius 6, 1 px `--field-line` on the four sides, background `--field-bg` (it alternates with what the field sits on: `--surface` on the page or the drawer, the soft fill `--field-soft` on a surface; see Container), text 13 px (16 px on touch to avoid zoom on iOS). The fill never changes with the state |
| Line | `--field-line` is the lightest grey that reaches 3:1 (WCAG 1.4.11) on the page, the drawer and the surfaces: `#8c8c91` light, `#6a6a70` dark |
| Hover | Only the frame changes, to `--field-hover-border`; no halo |
| Focus | A ring around the whole field (the person, 2026-12-12: «ya no me convence borde inferior para focus y error»): the frame in `--ui` and a 3 px halo outside it (`--shadow-field-focus`: `0 0 0 3px var(--focus-halo)`). It is a shadow, so nothing moves; the same language as the focus of buttons and links |
| Error | The frame in `--neg` with no halo, which wins over hover and focus; with the focus, the frame in `--neg` and a solid 3 px halo in `--neg` (`--shadow-field-error-focus`; the translucent `--neg-border` gave the halo only 1.5:1, below the 3:1 of WCAG 1.4.11, and the frame is already red before the focus); message below in 12/16 `--neg` with an icon; `aria-invalid="true"` and `aria-describedby` to the message |
| Disabled | No fill, a dashed 1 px `--border` and `--text-3` text; no hover |
| Read-only | `readonly`: no fill, a solid 1 px `--border` on the four sides and `--text` text that can be selected and copied, with the default cursor; no hover change; the focus and the error show the same ring as in an editable field. It differs from disabled, which has the dashed line and the muted text (ticket 311, the person, 2026-12-07) |
| Container | A field alternates with what it sits on, never only a border (the person, 2026-12-12). On the page body or the drawer, which are the same colour, the fill is `--surface` (white in light, `#18181b` in dark). On a surface (card, table, dialog, menu) it is the soft fill `--field-soft` (`#1111110e` light, `#0f0f12` dark), which a rule on `[data-slot="card"]`, dialogs and menus sets by overriding `--field-bg`. A table's search follows the same rule |
| Help | 12/16 `--text-2`, linked with `aria-describedby` |
| Hint and status | `Field` has a fixed `hint`, always shown and not live, and under it one live status line: error, else `success` (`--pos` with an `aria-hidden` check), else help. `aria-describedby` lists the status first, then the hint. `count` puts «n / max» at the end of the label's line, for a text with a maximum, and describes the field too (ticket 356) |
| Required | No mark: required fields carry `required` and `aria-required`. When a form has an optional field, that one says «(opcional)» in its label |
| Textarea | `Textarea` in `@workampo/ui/forms` (ticket 828). Min height 88, padding 8 12, line height 1.5, vertical resize; the rest as the input |
| Select | Chevron at the right, padding-right 32 |
| Beside | `beside` of `Field`: an icon button about what is chosen, 4 px at the right of the control, which takes the rest of the width («Qué puede hacer un Administrador» in «Dar acceso», ticket 732) |
| Input group | One bordered box with a prefix (`--text-2`) and the input; the hover frame, the focus ring (`:focus-within`) and the error ring go on the whole group, and `aria-invalid` on the input turns the group's frame `--neg`. The group follows the field's states as a whole: disabled (no fill, dashed `--border`, `--text-3`) and read-only (no fill, solid `--border`, no hover change, focus as in an editable one). The prefix is `aria-hidden` and `dir="ltr"`; clicking it focuses the input; it is for a prefix that is not an address (see the next row) |
| Address field | A slug or address field has no prefix: the input holds only what changes (`northwind`) and under it, in 12/16 `--text-2`, the full address that results, updated while the person types, with the slug in bold (`app.example.com/c/**northwind**`, shown as text, not as a link). `InputGroup` is not used for an address (ticket 311, the person, 2026-12-08; the same rule the person gave on 2026-12-06 for the company settings, ticket 100) |
| Search | Input with a 16 px icon at left 12, padding-left 36; label visually hidden |
| Form | `Form` stacks its fields and actions 16 px apart and turns off the browser's validation; our messages show the errors. When it opens, its first field takes the focus, since the form is the page's task (the person, 2026-11-25); a form that is not, such as a list's filters, opts out with `focusFirstField={false}`. One form per screen takes the focus: with two, the one that is not the screen's task opts out, or the last one shown would win. On a submit that leaves a field marked invalid (`aria-invalid`), the focus goes to the first one that can take it, unless the screen moved the focus itself during the submit (its summary banner), so its button is never disabled (ticket 542, E9); the bar's button submits it through the form's id. `FormActions` holds its buttons right-aligned, secondary then primary, 8 px apart, wrapping on a narrow screen; `start` puts them at the start, primary first, in a short form inside a [banner](#banners) (ticket 829). An `Input` with `short` is no wider than a figure needs (144) |

- **E1 address line.** `Field` with `address={{ before, slug, after }}` shows under its control, before the hint, the full address in 12/16 `--text-2` with the slug in bold, `dir="ltr"`, linked to the control in `aria-describedby` after the status and the hint (ticket 328).
- **E2 group.** `Field` with `group` is for a control that is a radio group, not an input: its label is text (`aria-hidden`), not a `label` pointing at nothing, and the group names itself (ticket 328).

### Field that saves itself

`AutoField` in `packages/ui` (forms family; ticket 453, mockup `prototype` `screens/shared/_AutoField.dc.html`, ✓ and ✕ @ 1bee911, note 587). The text of a [record or a settings page](patterns.md#how-it-saves-by-screen): one datum that saves on its own ([ADR-0104](../adr/0104-how-editing-saves.md)). The same `Field` and `Input` as a form; only the wrapper changes. A screen passes its `label`, its saved `value`, `onSave`, `readOnly`, `help`, `placeholder`, `maxLength` and its texts (`labels`: the pencil's tooltip, «Editar nombre de la empresa»; the hidden hint, «Enter guarda, Esc deja lo que había»; «Guardado»; the names of ✓ and ✕, «Guardar» and «Descartar cambios»), and never copies its markup. With `suggestions` (a unit's type; ticket 613) the same field is a combobox: it lists the values the screen offers, each with its icon if it has one (ticket 617, mockup @ 06299c5; the ones with none keep its room when another has it), all of them until the person types, takes any other text, and a pick saves; Esc closes the list first. `SuggestInput` is that list on its own, for a form. `onSave` gets the trimmed value with its spaces collapsed and answers `saved` (with `value` when what was saved is written another way: «edificio», «Edificio»), `invalid` with the error text, `failed` (no connection, a server failure), or `ask` (mockup @ 88e1c8d): the change needs a dialog first (an address that moves a place), the field shows the saved value again and the screen opens its dialog, saving the value it got when it is confirmed; the screen shows its own toast («Nombre guardado» with «Deshacer», or the error); «Deshacer» calls the screen's save with the previous value.

| Moment | The field's right side |
|---|---|
| Rest | Nothing |
| Hover | A pencil in `--text`, which does what pressing the field does (it is not a separate button: `aria-hidden`, no tab stop), with the tooltip «Editar …» |
| Focus, unchanged | Nothing, only the ring |
| Value changed | Two icon buttons, ✓ (does what Enter does: saves) and ✕ (does what Esc does: puts back what is saved), 28 px each, monochrome in `--text-2`; on hover ✓ takes `--pos` on `--pos-bg` and ✕ `--neg` on `--neg-bg`; their tooltips name the key, «Guardar · Enter» and «Descartar cambios · Esc»; the text leaves them room. Back to the saved value, they go |
| A refused value | Only ✕, to put back what is saved |
| Saved | A green ✓ (`--pos`), 1.5 s |
| Someone else changed it | ✓ and ✕, always in view, now «Guardar lo mío» and «Dejar lo suyo» |

- **Someone else changed it while it was being edited** (ticket 548; `onSave` answers `conflict` with `theirs` and `notice`): nothing is saved, what was written stays, the border is amber (`--warn-text`; `--warn-dot` gives only 2.87:1 on the page and the drawer, below the 3:1 of a field's line), unless what is then saved is refused, when the error's wins, and the notice goes under the field in `--warn-text`, with its icon: «Alguien ha puesto «Norte 2» mientras editabas. Guarda para dejar lo tuyo o descarta para quedarte con lo suyo.» Enter and ✓ save mine, Esc and ✕ leave theirs, and leaving the field saves nothing. If it changed again, it says so again.
- Nothing below the field moves, except an error or that notice, which goes under it with the error ring (it is rare and must be read).
- It saves with Enter or on leaving the field; the same value saves nothing. Esc puts back what is saved and saves nothing.
- While it saves, a second Enter or leaving does not save twice.
- Refused: the value stays, unsaved, with the error under the field; after Enter the focus stays in the field; leaving it with a click does not bring the focus back.
- Failed: the field goes back to what is saved; the screen's toast says why.
- ✓ and ✕ (the person, 2026-12-20, note 587: «al probar, sin pensarlo, me fui a hacer click ahi»): pressing one never takes the focus from the field before it acts, since leaving the field saves and ✕ would save what it discards. They have an accessible name and stay out of the tab order: with a keyboard, Enter and Esc are there.
- Touch with no physical keyboard (`pointer: coarse`): the same ✓ and ✕, with no tooltip, and no pencil; leaving the field saves.
- A screen reader hears a hidden text tied to the field: «Enter guarda, Esc deja lo que había».
- Read-only: a [data field](#data-field), with no border and no pencil.
- Inside a [form](#edit-surface) or a [group](#edit-group) it warns in development and fails a test: there the data save together with the form's or the group's bar.
- ✓ and ✕, the pencil and the saved ✓ appear and go at once, with no motion ([motion](patterns.md#motion)).

- **E3 the keys only once it changes.** Entering the field without changing anything shows no keys and nothing below moves; changing the value shows ✓ and ✕ inside the field, at its right.
- **E4 Enter saves.** With the value changed, Enter saves it, the ✓ shows in the field and the screen's toast says so.
- **E5 Esc goes back.** With the value changed, Esc puts back the saved value and saves nothing.
- **E6 a refused value.** «Nombre de la empresa» empty and Enter: nothing is saved, the error goes under the field, the focus stays in it and only ✕ shows; Esc or ✕ brings the saved name back and the error goes.
- **E11 no connection.** With the value changed and no connection, Enter saves nothing, the field goes back to the saved value and the screen's toast says there is no connection.

**In a screen of the app it is never used bare** (ticket 662): `SavedField` (`modules/_core/src/app/web/companies/workspace/_shared/saved-field/`) wraps it. The screen passes `send` (how the value goes to the API, which answers the `changes` it left in the history), `saved` (the toast's text) and `refusals` (the API's answers that stay in the field); the ✓, the toast, its «Deshacer» when the change can be undone, the errors and putting the value back come with the piece. What is of the person and not of a company (their name in Mi cuenta, ticket 770) passes no `slug` and has no «Deshacer»: it leaves no history. `pnpm check:repo` fails when a file of an app takes `AutoField`, `AutoSelect`, `AutoDate`, `AutoChecks` or `AutoAvatar` from `packages/ui` outside that folder. `AutoField` takes a `handle` for it: `putBack()` shows again the value the screen passes and takes the focus if nothing has it.

### Data field

`DataField` in `packages/ui` (forms family; ticket 453). A datum that can only be read: the label as a field's, the value as text in `--text` with no border or fill, `dir="auto"`, «—» when empty. What a [record](patterns.md#record-and-form-panels) or a setting shows to whoever can only view it, and what a read-only field that saves itself becomes.

- **E9 read-only.** Whoever can only view a record sees its data as text, with no borders, pencils, «+», ✕ or camera on the avatar.

### Control that saves itself

`AutoSelect`, `AutoDate` and `AutoChecks` in `packages/ui` (forms family; ticket 542, mockup `prototype` `screens/shared/_AutoPick.dc.html` @ f9130eb, used by the unit record of `screens/app/Structure.dc.html`). The other data of a [record or a settings page](patterns.md#how-it-saves-by-screen): a select, a date, or a group of checkboxes, each saving when it changes ([ADR-0104](../adr/0104-how-editing-saves.md)). The same `Field`, `Select` and `Input` as a form; only the wrapper changes. A screen passes its `label`, its saved `value` (a key, an ISO date, or a list of keys), its `options` (a select's and the checkboxes'), `onSave`, `readOnly`, `help` and its texts (`labels`: «Guardado»). `onSave` gets the new value and answers like the [field that saves itself](#field-that-saves-itself) (`saved`, `invalid` with the error text, `failed`), or `ask`: the change needs a dialog first ([how it saves](patterns.md#how-it-saves-by-screen)), the control shows the saved value again and the screen opens its dialog, saving when it is confirmed. The toast with «Deshacer» comes from the common piece that wraps it in the app, as for the [field that saves itself](#field-that-saves-itself); each control gets its wrapper in that folder with the first screen that uses it.

| Moment | The control |
|---|---|
| Rest, hover, focus | The control as in a form; no pencil and no keys: a change is the save |
| Changed | It saves at once (a date typed from the keyboard waits until it is complete); while it saves, another change waits for the answer and then saves too |
| Saved | A green ✓ (`--pos`) for 1.5 s, in the right slot of a select or a date (the select's arrow makes room), at the top end corner of a group of checkboxes, outside its legend, so the group keeps its name |
| Refused | The saved value again, with the error under it and the error ring, until the next change |
| Failed, or `ask` | Back to the saved value; the screen's toast says why, or its dialog opens |
| Someone else changed it (`AutoSelect`, ticket 548) | Their value, with the notice under it in `--warn-text` and its icon until the next change: «Alguien lo ha cambiado mientras editabas y ahora ves lo suyo. Tu cambio no se ha guardado: si lo quieres, elígelo otra vez.» A choice waiting behind it is not sent |

- The ✓ appears and goes at once, with no motion ([motion](patterns.md#motion)).
- A screen reader hears the ✓ as «Guardado» (`role="status"`) and the error, always-present live region; the error has its icon, as in a [field](#fields).
- Read-only: a [data field](#data-field) with the option's label, the date as the screen formats it, or the checked options joined by commas.
- Inside a [form](#edit-surface) it warns in development and fails a test.
- `compact` (`AutoSelect`, ticket 413, the role of an access in `screens/app/Members.dc.html`): at the end of a line of a list, 28 high (44 on touch) and as wide as its options, with its label only as the accessible name («Rol en Sede Norte»). It has no room for an error: a refusal is said by the screen's toast; only the notice that someone else changed it goes under it. A line of a settings page that explains it (the time zone, ticket 809) passes the id of its text in `aria-describedby`.
- A control with no `Field` of its own that saves when it is chosen, such as the `Segmented` of the company's language, puts that notice under its row with `ChangeNotice`, always there so a screen reader hears it.
- `AutoSelect` takes a `handle`: `choose(value)` saves as if the person had chosen it. «Reintentar», in the toast of a failure, uses it (`retry` of `SavedSelect`), so a second attempt that works also shows and says the ✓.

- **E2 of ticket 542, a select saves when it changes.** In a record, choosing another «Tipo» saves it at once, with the ✓ and the screen's toast with «Deshacer».
- **E3 of ticket 542, «Deshacer» goes back.** Just after changing «Tipo», «Deshacer» in the toast saves the previous value again and the select shows it.

### Avatar that changes its image

`AutoAvatar` in `packages/ui` (content family; ticket 542, mockup the head of `prototype` `screens/shared/_Drawer.dc.html` @ f9130eb, `avatar.edit`). Every image shown as an [avatar](#avatars), the company logo, a unit's image and those to come (an animal's or a batch's photo), is changed from that avatar, never in a separate field ([ADR-0104](../adr/0104-how-editing-saves.md)). It is the avatar as a button: its `kind`, `name`, `src` and `size`, `onSave` and its texts (`labels`: «Cambiar imagen», «Quitar imagen», «Guardado»). `onSave` gets the chosen `File`, or `null` to remove the image, and answers like the [field that saves itself](#field-that-saves-itself); the screen uploads it (the app crops it square to the centre) and shows the toast with «Deshacer». It takes PNG, JPG or WebP up to 5 MB: another type or a larger file saves nothing and its error goes under the avatar («Usa una imagen PNG, JPG o WebP.», «La imagen pasa de 5 MB. Elige una más pequeña.», texts the screen passes).

| Moment | The avatar |
|---|---|
| Rest | The avatar, as anywhere else |
| Hover or focus | A camera icon over it, on a veil of `--text` at 55 % with the icon in `--bg`, and the tooltip «Cambiar imagen»; the focus ring in `--ui` around it |
| Pressed, no image | The system's file picker, images only |
| Pressed, with an image | A short [menu](#popover-and-menu) under it: «Cambiar imagen» (the file picker) and «Quitar imagen» (a danger item) |
| An image dragged over it | The camera veil shows, as a drop target; dropping it saves it |
| Saving | `aria-busy`, and a second choice waits; the new image shows when the screen passes it |
| Saved | The image, and the green ✓ at its corner for 1.5 s |
| Refused or failed | The previous image; the error under it, or the screen's toast |

- An accessible name on the button: «Cambiar imagen»; when a screen shows several, it passes the label with the name («Cambiar imagen de Finca Los Robles»). The ✓ «Guardado» is announced (`role="status"`, outside the button) and the error too, tied to the button. A second choice made while saving waits and saves after it. Inside a `form` [surface](#edit-surface) it warns in development and fails a test: a create form uploads nothing until its bar.
- Touch (`pointer: coarse`): no hover, so a small camera badge stays at its bottom end corner; a press opens the same picker or menu.
- The camera, the veil and the ✓ appear and go at once; the menu enters as any [menu](#popover-and-menu) ([motion](patterns.md#motion)).
- Read-only: the plain [avatar](#avatars), no camera, no button.
- An image that is not an avatar (the public page's share image, 1200 × 630) keeps its drop zone.

- **E4 of ticket 542, an image from its avatar.** In a record whose avatar has no image, pressing the avatar and choosing an image shows it in the avatar and the screen's toast with «Deshacer»; with an image already there, pressing it offers «Cambiar imagen» and «Quitar imagen».

### Edit surface

`EditSurface` in `packages/ui` (forms family; tickets 453 and 542). The surface, a panel or a page, gives its type to what it holds: `record`, `form` or `settings`, and whether it is read-only. A [drawer](#drawer) with its `type` is one already; a page that is a record or a settings page wraps itself in one. What is inside reads it (`useEditSurface`), and it checks that nothing mixes two ways of saving ([ADR-0104](../adr/0104-how-editing-saves.md)):

- in a `record` or `settings`, a loose editing control (an `Input` or a `Select` of `packages/ui` without the [field](#field-that-saves-itself) or [control that saves itself](#control-that-saves-itself) around it) warns in development and fails a test; a [group](#edit-group) or a dialog with its own «Guardar» inside a record or settings is a `form` surface of its own (a `Form` inside a `record` or `settings` is one for what it holds);
- a piece that saves itself inside a `form` warns in development and fails a test;
- a `Form` inside a `record` does not take the focus (a record opens to be read);
- in a read-only surface the pieces that save themselves are [data fields](#data-field) and the avatar has no camera.

- **E6 of ticket 542, the code does not let mix.** A loose `Input` inside a record, or a field that saves itself inside a form, fails the edit surface's test.

### Edit group

`EditGroup` in `packages/ui` (forms family; ticket 542, mockup `prototype` `screens/app/HerdSettings.dc.html` @ f25513b). Data that only make sense together, in edit mode, on a record or a settings page ([how it saves](patterns.md#how-it-saves-by-screen); [ADR-0104](../adr/0104-how-editing-saves.md)): a `group` named by its `label` that is a `form` [surface](#edit-surface) for what it holds, so its plain `Input`, `Select` or `Segmented` are allowed and a piece that saves itself is not. Under it, the [save bar](#save-bar) of size `group`, only while `dirty`, with the group's text («Número de manejo y nombre sin guardar»), «Cancelar» and «Guardar». The screen keeps the group's values, its preview changing at once, and passes `dirty`, `busy`, `onSave`, `onCancel` (back to what is saved, with no question) and its texts. The other fields of the screen keep saving themselves. An error between its fields goes on the field that has it and «Guardar» saves nothing. Read-only: its fields are [data fields](#data-field) and there is no bar.

- **E8 of ticket 542, a group saves together, with its bar.** In Configuración de Ganado, «Número de manejo» and «Nombre en pantalla» are one group; choosing «No usamos número de manejo» changes the preview at once and shows under the group the bar with «Cancelar» and «Guardar»; «Nombre en pantalla» moves to «El crotal entero» inside the group, still unsaved; «Cancelar» puts both back to what is saved.

### Save bar

`SaveBar` in `packages/ui` (forms family; tickets 453 and 542, mockup `prototype` `screens/shared/_SaveBar.dc.html` and `.savebar`, `.savebar.is-group`, `.savebar-docked` in `screens/shared/ds.css` @ 8783a41; both sizes in `screens/shared/Foundations.dc.html` @ 87cb03c). The one piece for saving several fields together ([how it saves](patterns.md#how-it-saves-by-screen); [ADR-0104](../adr/0104-how-editing-saves.md)), with two sizes. An inverted surface: its text, then «Cancelar» (the inverted secondary, outlined in `--bg`) and its button (filled `--bg`, text `--text`), 8 px apart, small; busy, its button reads «Guardando…» with its spinner and a second press does nothing. `role="region"` named by its text. Drawn only while `dirty`, never on a read-only [surface](#edit-surface), and never for a whole page in edit mode nor in a record's foot. Texts come as props.

- **`form`**, the end of a create form: its button names the creation («Crear empresa», «Invitar», «Dar de alta»). On a page it stays fixed while scrolling, sticky 16 above the bottom, as wide as the form (its text at the start, its buttons at the end), padding 12 12 12 16, radius 8, `--shadow-float` («Empresa nueva sin crear», `screens/app/LargeFormExample.dc.html?mode=create` @ 88e1c8d); `docked`, it is a [drawer](#drawer)'s foot, ink from side to side, with only «Cancelar» and the button at the end (`screens/app/HerdAnimals.dc.html` @ fc624f1, «Nuevo animal»; `HerdLots`, `Members` and the backoffice's `BoStaff` @ f25513b). The form opens clean and with no bar; it appears with the first change. Its button can always be pressed: what is missing is marked on its own field and the focus goes there ([Form](#fields)), never a disabled button; the one exception is a button that says how many it creates (`disabled`, ticket 411), while there is none or they pass a limit the form already names. «Cancelar» with something written asks «Seguir editando / Descartar». A [card screen](#card-screen) of one step (signing in, the access code, «Nueva empresa», accepting an invitation) has no bar: it ends in its primary button.
- **`group`**, right under an [edit group](#edit-group), as wide as it, static, padding 8 8 8 14, 13 px, no shadow: «Cancelar» and «Guardar»; «Cancelar» puts the group back without asking.
- On a narrow screen its buttons wrap. It appears and goes at once, with no motion, like the toast and the tooltip ([motion](patterns.md#motion)).

- **E9 of ticket 542, creating ends in the bar.** «Nuevo animal» opens empty and with no bar; writing in a field shows the foot's bar with «Cancelar» and «Dar de alta», and nothing is saved until «Dar de alta»; «Dar de alta» with no birth date says «Pon la fecha de nacimiento.» on that field and the focus goes there; cancelling, discarding and opening «Nuevo animal» again shows it empty and with no bar.

### Section action

A section of a record that adds something (an access, an address) has a «+» icon-only button next to its title: `subtle`, with its tooltip and accessible name equal («Dar acceso»), as the [icon or text](#buttons) rule says. Not drawn in a read-only record. Where a tab already names the section, it goes at the right of its sentence (ticket 413).

It opens a block under what there is (`RecordBlock` of the web: `--border`, radius 8, padding 12, a `group` named as the «+»), with a [form](#fields) inside and «Cancelar» and «Guardar», small, at its end; the block saves on its own, so there is no save bar. While it is open the «+» goes; the focus enters its first field and comes back to the «+» when it closes. Something chosen and not saved is kept from one tab to another, and closing the record asks «¿Descartar los cambios?».

### Choice controls

| Component | shadcn | Spec |
|---|---|---|
| Checkbox | `Checkbox` | 16 px, ink when checked. Each one has an accessible name ("Select Marc Puig", "Select all") |
| Choice card | `ChoiceCards` in `@workampo/ui/forms`, native radios (ticket 411) | A column of cards, 8 px apart, under the group's label (12/16 weight 500, which names the `radiogroup`). Each card: padding 12, radius 8, `--border`; the radio, the option's name (13 px weight 500) and, optional, a line in 12/16 `--text-2` that says what it means and describes the radio. Selected: `--text` border + 1 px ring. The whole card is pressed; Tab enters on the chosen one and the arrows choose, as the browser does. `aside`, optional: an icon button at the end of the card, that tells more of the option and never chooses it (ticket 732). `leading`, optional: the person's avatar between the radio and the name, all centred, when the options are people (ticket 360). `disabled`, optional: the card stays but cannot be chosen, its name in `--text-3` and its line saying why (ticket 827) |
| Switch | `Switch` | 36 × 20 track, 13 px thumb. Off: 1.5 px `--field-border` outline and thumb. On: `--ui` track, `--on-ui` thumb. `role="switch"`, label next to it and «Activado» / «Desactivado» beside it, so the state is not conveyed by colour alone (ticket 209) |
| Segmented | `Segmented` in `packages/ui` (forms family), own radio group (ticket 279) | Padding 2 inside a `--border` box, radius 6; segments 28 high, radius 4, 12 px; selected: `--surface` and the control border `--border-hard`, in light and dark, so the chosen option is never darker than the track (the person, 2026-12-20), small shadow, weight 600. The track is `--chrome-control`, darker than `--surface` in both themes. Radio-group semantics, not `aria-pressed`: `role="radiogroup"` with `radio` options and `aria-checked`; Tab enters on the checked option, arrows move and choose. Each option has `name` (its accessible name), `label` (what shows) and an optional `lang`. One tooltip per option equal to its accessible name (hover and focus after 300 ms, none on touch). The tooltip loads on the first pointer or focus over the group, so it stays out of the screen's first load (ticket 304); the focused option keeps its focus when it arrives, and a press in progress is not interrupted. The busy option shows a spinner in `--info` and `aria-busy`, and its text does not change colour; choosing the checked option while another one is busy returns to it and cancels that change (ticket 304). On touch screens segments are 40 × 36. Rule: a segmented control while there are up to 5 options; beyond that, the `Select` |
| Tabs | `Tabs` (`@workampo/ui/layout`) | **No background** (the person, 2026-12-20: «tabs no necesitan fondo, solo borde y opcion resaltada»): the strip takes the colour of what surrounds it, with only the bottom line and the selected tab marked. 36 high, 13 px, bottom border `--border`; selected: 2 px `--text` underline, weight 600; the panel starts 24 px under the bar (16 on phone), the gap of the blocks around it. `role="tablist"` / `tab` / `aria-selected`; scrolls horizontally on narrow screens. `notice` (ticket 851): the warning sign, 16, 6 px after the label, in `--warn-text` or, for what is full or failed, `--neg`; its text is read after the label («Límites, cerca del límite»), and the panel says it in full. With tone `info` (ticket 829) it is a dot, 6, in `--info`: nothing is wrong, something waits for an answer («Límites, pide más») |
| Filters button | `FilterButton` + `FilterPanel` in `@workampo/ui/data` (bottom sheet on touch; ticket 395) | Icon only (the funnel), its accessible name and tooltip the summary of the active filters; with any active, a count in ink and a × «Quitar filtros» behind a thin line, in a `--field-line` frame. The filters of the current view alone give a hollow count and no × (ticket 396). The form inside has checkbox (or radio, a group of one choice) groups with each option's count, in one level or two, and a primary «Mostrar N». Behaviour: [patterns](patterns.md#lists) (ticket 209, 2026-11-28, replacing the filter chips) |
| Tag | `Tag` in `@workampo/ui/content` (ticket 411) | 24 high pill, `--muted`; a 20 px remove button with `aria-label="Remove …"` (32 px on touch); error variant `--neg-bg` / `--neg` (e.g. an invalid email), said to a screen reader too with the app's words, never by the red alone. A long value breaks inside the pill |
| Tags field | `TagsInput` in `@workampo/ui/forms` (ticket 411) | Several short values in one field (the emails of an invitation): a box like the input's, that grows up to 240 px and then scrolls, so with many values what is said under it stays in view, with a [tag](#choice-controls) per value and the input after them. Nothing is added while the person writes; a value becomes a tag with a comma, a semicolon, a space or Enter (which never sends the form), or on leaving the box (going to one of its tags is not leaving it). Pressing anywhere in the box writes, 44 px high on touch. How many there are is said after each change and with the field. Of what is pasted, also by lines, the complete values are added and the last one stays in the input with the focus. A repeated value, whatever its case, is not added again; an invalid one is a red tag and the field's help says what happens with it. Taking a tag out moves the focus to the input. `onWriting` gives what is still being written, for a form that counts it |

- **E1 described group.** `Segmented` forwards `aria-describedby` to its radio group, so a help text can describe it (ticket 328).

### Unit picker

`UnitPicker` in `packages/ui` (forms family; ticket 407), wherever a unit is chosen: «Dentro de» and «Mover…» in Empresa › Estructura, «Dónde» when inviting or giving an access, the page scope of the modules and the forms that ask for a place. It replaces the native select, which cannot show the avatar. Mockup: `prototype @ bc068be`, `screens/shared/unitpick.js` and `_UnitPick.dc.html`. It knows no API: it receives the units already loaded, in tree order, each with its `depth` (0 the root), its `path` and an optional `note`.

```tsx
<Field label="Dentro de" help={help} error={error}>
  {(control) => <UnitPicker {...control} options={units} value={parent} onChange={setParent} labels={labels} />}
</Field>
```

- **E1 button.** The `field` variant has the select's look (36 / 44, chevron at the end) with the chosen unit's small avatar and its text, cut with an ellipsis; by default the path, or the name of the root (`buttonLabel` changes it: «Northwind Logistics (toda la empresa)»). The `chip` variant, the scope in a module's header, is a small secondary button up to 260 px (160 on a phone) with an `aria-label` and a `tooltip`; a `generic` option, not one place («Toda la finca»), shows the place pin instead of the avatar, as does a chip with no value. It takes `Field`'s `id`, `aria-invalid` and `aria-describedby`, so the label names it and its help and error describe it.
- **E2 list.** A non-modal dropdown like the [menus](#popover-and-menu): below the button, aligned to its start, rising above it when there is no room, as wide as the field (at least 280 for the chip), 320 high at most, with the search box fixed on top and the rows scrolling. Each row: the 20 px company avatar (from `avatarName`, else the name), the name, the note under it in 12 px `--text-2`, and a check at the end of the chosen one (`menuitemradio`, `aria-checked`). Choosing, Esc or a press outside close it and the focus returns to the button.
- **E3 tree.** The root is the company, with its name and avatar; it never folds and takes no indent. A unit with units inside has the tree's chevron before its avatar, with «Plegar …» or «Desplegar …» as its tooltip and name; a leaf keeps the same 24 px of room, so the avatars of a level line up. Each level is indented so its chevron sits under its parent's avatar.
- **E4 what it opens on.** It opens on the first level and the chosen unit's branch, and keeps what the person opened or closed while the page stays open. `unfolded` lists units that also start open (moving a unit: the units of the place it is in; ticket 73, scenario 73-9).
- **E5 search.** Always there; it ignores case and accents and looks in the name and the path. With text the list is flat, with the path under each result below the first level; with no match, `labels.noMatch` in a `role="status"` line. Closing clears it.
- **E6 keyboard.** Enter, Space or ↓ open it with the focus in the search box; there the letters stay in the box, ↓ goes to the chosen unit (else the first) and Tab or Esc close. On a row, ↑ ↓ Home End move, Enter or Space choose, typing a name's first letters goes to it, → unfolds and ← folds (mirrored in RTL). The chevron is for the pointer and takes no focus; the row carries `aria-expanded`.
- **E7 touch.** Rows are 36 high at least, 44 on touch.
- **E8 no value.** The `placeholder` in `--text-3`, no avatar, and no row checked.
- **E9 units left out.** What cannot be chosen is not shown, never greyed: the caller filters (moving a unit leaves out itself and what it holds; a branch administrator gets only their branch, whose top unit stands as the root).

## Content

### Cards and stats

shadcn `Card`.

- Card: `--surface`, 1 px `--card-border` (14 % ink in light, 10 % white in dark), radius 8. Padding 20 (16 on phone); with a header: head 16 16 8, body 0 16 16. `heading` titles a card inside a page with an `h2` (weight 600 `--text`) 12 above its content.
- Secondary panel (the person, 2026-12-17: «variante nueva panel sin borde si: sepuede usar en otros lugares»; ticket 537): a card variant with a 1 px `--card-border`, **no background** (transparent), radius 8 and the same padding as the card (20; 16 on phone). It always accompanies a card with a background that is the main block: the figures next to a chart, a summary next to a table. Never the main block of a page, never the only card on a page, and never nested inside another card. It is hidden when what it accompanies takes the full width (for example the table view of a chart). Documentation only for now: the component is not built.
- Description list: `DescriptionList` (content family), a `<dl>` of term (`--text-2`) and details (`--text`) side by side, 13 px, gap 12, wrapping on a narrow screen; `dir` fixes the details' direction (`ltr` for an address).
- Stat (KPI): card with padding 16, label in meta, value 24/32 weight 600. When the KPIs filter the list below, the group is a `radiogroup` under the foldable «Cifras» title and each KPI a `radio`, none checked at first; the checked one is filled and bold. A KPI that does not filter is a plain card, or a link when it belongs to another page ([patterns](patterns.md#lists); ticket 209, 2026-11-28, replacing `aria-pressed` buttons).
- KPI grid: 4 columns on desktop, gap 16. No KPI cards below 1024 px (ticket 209, replacing 2 columns on touch).

### Badges and small marks

| Component | shadcn | Spec |
|---|---|---|
| Badge | `Badge` | Pill, padding 2 8, 12/16 weight 500, a 6 px dot in the text colour + text. Variants: `pos` (Active), `info` (Invited, «Pendiente»), `warn` («Caduca pronto»), `neg` (Failed, «Caducada»), neutral `--muted` («Suspendido»), `plain` without dot (roles: Owner, Admin). Which status gets colour and its tone: [patterns](patterns.md#colour-with-meaning); a state's badge comes from [`StatusBadge`](#status-badge), not from a screen |
| Edited pill | custom | 18 high pill, `--muted`, 11 px weight 600, 6 px `--warn-dot` dot. Only next to a saved view that has unsaved changes |
| Kbd | `Kbd` | 11/16, min width 16, 1 px `--border-hard` with 2 px bottom, radius 4, `--text-2` |
| Count | custom | 20 high pill, `--neg` with `--on-neg` text, 11 px weight 600; a dot in the rail and the topbar bell. Notifications only: red here means "unread", never "error" ([patterns](patterns.md#navigation)). The accessible name carries the number ("Notifications, 3 unread") |
| Staff tag | custom | "STAFF", 11 px weight 600, radius 4, 1 px `--border-hard`. Backoffice workspace button |
| Labelled divider | custom (`LabelledDivider`, content family) | A 1 px `--border` line, a short label in 13 px `--text-2`, another line, 12 px apart; the lines are `aria-hidden`, the label is read once. Between two ways to do the same thing, such as the email and Google on the sign-in card («o», ticket 280) |

### Status badge

`StatusBadge` (content family, on `Badge`; the person, 2026-12-08; ticket 349, the map in the `prototype`, `screens/shared/status.js` @ 9c01af7): one component per kind of record that takes the state and gives its badge, so a state has the same name, tone and dot in the tables and their cards, the figures above a list, a record's panel, the filter options and the home's bars and legends. A screen never chooses the tone of a state. The mapping lives in one place; a new kind or state is added there.

- **Props:** the state (and the kind through the component's name, `CompanyStatusBadge`…), and `text?` to change the words in one place («Caduca en 20 h») without changing the tone. It also gives the tone as a colour for a bar segment or a legend dot drawn beside the badges.
- **Kinds today and their states (tone):**

  | Kind | States |
  |---|---|
  | Company | Pendiente (info), Activa (pos), Suspendida (neutral), Rechazada (neg) |
  | Account | Activa (pos), Bloqueada (neg) |
  | worKampo team member | Activo (pos), Invitación pendiente (info), Caduca pronto (warn, under 24 h) |
  | Member | Activo (pos), Pendiente (info) |
  | Invitation | Pendiente (info), Caduca pronto (warn), Caducada (neg) |
  | Sign-in attempt | Entró (pos), Fallido (neg), Caducado (warn) |
  | Session | Activa ahora (pos), Cerrada (neutral) |
  | Team access | Acceso del equipo (warn), Miembro (neutral), Edición activada (warn), Solo lectura (neutral) |
  | Service objective | Cumplido (pos), En riesgo (warn), Incumplido (neg) |
  | Trial | Prueba (neutral; warn in its last 7 days) |
  | Plan usage | Dentro del límite (neutral), Cerca del límite (warn, from 80 %), Lleno (neg) |
  | Unit | Activa (pos, no badge in the list), Desactivada (plain), Sin administrador (warn, only an active unit) |
  | Deadline | Vigente (neutral), Caduca pronto (warn, 48 h or less), Caducado (neg) |

  Thresholds of urgency: [patterns](patterns.md#colour-with-meaning). Each business module adds its kinds on the same rule (Ganado: presence, identification, category, lot, tenure), colour only where it means something.

**Search highlight** (the unit list, ticket 73): the text a search matches in a name goes in a `<mark>`, `--info` at 20 % behind the text, radius 2, text colour unchanged; case and accents do not matter, as in the search. `HighlightedText` (`_shared/layout` of the core module, arriving with the structure page); a column's `cell(row, query)` receives the list's search text.
- **A figure with a badge:** the list package's figure carries the state's badge above and the number in `--text`; totals have none.
- **A filter option with a badge or an avatar:** a state option carries its badge; an option that is a company or a person carries its avatar when the group has a search (more than 6); never both.
- **Role badge:** grey, with an icon before the name (crown, shield, person, eye; in the backoffice a shield and a headset) shared by every screen; the icon is decorative, the name is read.
- **Accessibility:** the state is text, never only colour.

### History

A list of what happened to a record, the same on the web and on the phone (the person, 2026-12-20: «historial como en la web»). A dot on a vertical line, one entry per row; the action and its date always at the right, in tabular figures; under it who did it, with the [avatar](#avatars) aligned under the text; a local state («Por enviar») at the end of that line, with its [status](#status-badge) tone. More entries come with «Cargar más» ([lists](patterns.md#lists)). The timeline is always on a panel, a [card](#cards-and-stats), in the web, the backoffice and the phone (the person, 2026-12-23: «el objetivo era que estuviera implementado sobre un fondo blanco como contenido principal de tab»); what goes above and below it, the error and the empty state stay outside. `History` brings that panel itself. `History` in `packages/ui` (content family, ticket 597), first used in the «Historial» tab of a unit's record, with the 5 latest entries of the last 30 days and «Ver todo»:

```tsx
<History label="Últimos cambios" items={[{ id, text, when: <time dateTime={at}>…</time>, by }]} />
```

### Avatars

`Avatar` in `packages/ui` (content family). The company logo in the shell is the `company` avatar, with the initials palette, as in the company picker. Initials and colour come from `packages/ui/src/content/avatar-initials/avatar-initials.ts`, so web, mobile and emails agree.

```tsx
<Avatar kind="person" name={user.name ?? user.email} />
<Avatar kind="company" name={company.name} src={company.logoUrl} size="lg" />
```

`name` is the name, or the email when there is none yet: the caller chooses. With `src`, the image takes the same size and shape; if it fails, the initials. Changing it is pressing it: the [avatar that changes its image](#avatar-that-changes-its-image) (ticket 542).

- **E1 shape from the kind.** Nobody picks it. Person: circle, 32 (large 48), initials 11 px (large 15). Company: rounded square 32 radius 6 (large 48 radius 8), initials 12 px (large 16). Weight 600.
- **E2 initials of a name.** The first letter of the first and the last word, or the first two of a single word: "Lucía Ortega" → LO, "Northwind Logistics" → NL, "Sol" → SO. Particles do not count ("María de la Cruz" → MC); accents and ñ stay ("Ñandú Álvarez" → ÑÁ).
- **E3 no letter first.** Only letters count: "3M España" → ME, "🚀 Rocket" → RO, "R2D2" → RD. No letter at all: a generic person icon on `--muted`.
- **worKampo's own support.** No person: `PlatformAvatar`, the circle with «wK» on `--muted` (ticket 462).
- **E4 no name.** The caller passes the email, which gives its first letter ("ana@example.com" → A).
- **E5 colour from the initials.** The same initials always get the same of six colours, `--avatar-1..6-bg` and `-fg` (violet, plum, slate, brown, teal, olive), on any screen and theme. Initials reach AA: 5.8–7.6:1 light, 8.2–9.2:1 dark. None is a status, data or commercial hue ([ADR-0105](../adr/0105-visual-language.md#2-colour-with-a-meaning)).
- **E6 image.** With `src`, the image takes the same size and shape as the initials (decorative, `alt=""`); if it fails to load, the initials and colour of E2–E5.
- **E7 small.** `sm`, the rows of the [unit picker](#unit-picker) (ticket 407): 20, radius 4 for a company, a circle for a person, initials 9 px, weight 600.
- **Alignment** (the person, 2026-12-12: «avatar siempre arriba mejor que centrado vertical»): an avatar next to two lines of text or more aligns to the top, at the height of the first line, never centred; in a one-line row it stays centred. In a tree the unfold arrow goes at the top too, at the avatar's height.
- **Accessibility.** Always decorative (`aria-hidden`): the name next to it carries the meaning; a lone avatar button has the `aria-label` ("Account: Lucía Ortega").

## Data

### Tables and card lists

`DataList` and its parts in `@workampo/ui/data` (ticket 395): `DataTable` on desktop, a card list on touch with the same rows; the views button, the table menu, bulk bar and pager below. The page owns the state (its URL) and the server's page; the package draws them and returns the next state (`ListState`, with `listStateFromSearch`, `listStateToSearch` and `listStateToQuery` for the route and the API). Every text comes in `labels` from the app. Header cells of a sortable column hold a button with the chevron and `aria-sort`.

| Part | Spec |
|---|---|
| Wrapper | `--surface`, 1 px `--border`, radius 8, horizontal scroll if needed |
| Header | 40 high, `--table-head`, 12 px weight 500 `--text-2`, `scope="col"` |
| Cell | Padding 8 12, top border `--muted`; row hover `--surface-hover`; selected row `--muted` |
| Numbers | Right aligned, `--text`, tabular |
| Person cell | Avatar + name (weight 500 `--text`) + secondary line (12/16 `--text-2`); the name links to the record |
| Row | The whole row opens the record's drawer, with hover; the name stays the link, for keyboard and new tab (ticket 209), without underline on hover: any text that opens the same as its row or card is not underlined, also in the rows of a record (`CardRow linked`, ticket 685; with a note under the name it is also `top`, and its button works apart from the row, ticket 768); a loose link or one inside a sentence is (note 664). The row, or the card, of the record that is open stays in `--muted` with `aria-current="true"`: `openId` of `DataList` (ticket 596) |
| Actions column | 56 wide, a quiet small icon button `aria-label="Actions for {name}"` opening a menu; header text visually hidden; on touch, at the end of the card. It is the last column and is never sorted, hidden nor counted by a view: a list gives it as `actions` of its config |
| Selection | First column with checkboxes; the header one is named «Seleccionar todos», with the tooltip «Quitar selección» while rows are chosen. On touch each checkbox has a 44 px touch area (ticket 209) |
| Card list (touch) | `<ul>`, `--surface`, 1 px `--card-border`, radius 8; each `<li>` padding 12: checkbox, avatar + name line, then badges and meta, row actions as a `…` icon button. The whole card opens the record (ticket 209) |
| Row link | `CardList` + `ListRowLink` (content family; `createLink(ListRowLink)` for routes): the whole row is the link, for lists that only open a record (the company picker). Flex, gap 12, min height 56, padding 12, hover `--surface-hover`, inset focus outline; leading slot (avatar), title (weight 500 `--text`), secondary line (12/16 `--text-2`, `aria-hidden`, so the link name is the title), decorative chevron `--text-3`. Rows divided by `--muted` |

**Short list** (`limit` in the list's config, ticket 336): a list inside a record. It is given every row and searches them itself; cards at every width, no figures, views, table menu nor pager. It shows the first `limit` rows and, under them, a small Subtle button «Ver N más», which shows the rest in place and moves the focus to the first one that appears.

### Matrix

`Matrix` in `@workampo/ui/data` (ticket 408, mockup `prototype` `screens/app/Roles.dc.html`): what each of a few columns allows, row by row and by areas, only to read. First used in Empresa › Roles. Every text comes from the app; a cell is `yes`, `no` or a text that says how far it reaches.

- **Desktop:** a table with the wrapper and header of the [tables](#tables-and-card-lists), without row hover; the columns centred, 128 wide, and the actions' one takes the rest (ticket 752). An area is a row in `--muted`, weight 600, `scope="rowgroup"`. Yes: a check in `--pos`; no: «—»; in part: its text in 12/16 `--text-2`. A row may have a note under its name, in the same small text.
- **Touch:** one column at a time, chosen in a [segmented](#choice-controls) as wide as the page, with the column's description under it, and a card list per area with its title. Yes: the check; no: a × in `--text-3`; in part: a half-filled circle in `--text-2`, with its text under the name. The row's note shows only when the chosen column allows it, whole or in part (ticket 752). The page owns the chosen column (`column`, `onColumnChange`), so it can live in the address.
- **Accessibility:** the check, the «—» and the × are read as «Sí» and «No»; the half circle is decorative, its text says it.
- **One column alone:** `MatrixList` is that list by areas with no selector, for one column shown out of the page (what a role can do, in a dialog; ticket 732). `heading` sets the level of the areas' titles.

### Views button

`ViewsButton`, at the end of the toolbar, before «…», on a table with views (ticket 396). Same frame as the Filters button (`framedClass`): 36 px high (44 on touch), the eye alone with the border on hover; with the view's name, the name (weight 500, truncated), a 6 px `--warn-dot` when edited and the menu's chevron; away from the home view, a `--field-line` line, `--surface` and the × «Quitar la vista» behind a thin line. It opens a [menu](#popover-and-menu) of 260 to 320 px: «Predefinidas», a radio group of «name · number»; «Guardadas», another of names, when there are any; and, after a line, the actions with their icons. The menu is never taller than its room on the screen: the views scroll and the actions stay in sight. «Eliminar vista» is the last one, with `danger`. An action that is off stays in the menu with `aria-disabled`, so its tooltip can say why. The saved views are drawn from `config.views` (those with `saved`, the snapshot of the table) and work through `savedViews` of `DataList`: `full`, `save`, `update` and `remove`, which answer `ok` or the text of the error, and `onDone`, for the toast. `DataList` asks the name and the confirmation; the app only talks to its API. Without `savedViews` the menu has no actions of saving. When to show each part: [patterns](patterns.md#lists).

### Table menu

A subtle icon button «…» (border on hover, ticket 313) with a tooltip at the end of the list's toolbar, opening a [menu](#popover-and-menu) with the table's tools, each with its icon and text: «Columnas visibles ›» (desktop; a submenu of `MenuCheckboxItem`, the first column checked and disabled), «Ordenar por ›» (touch; the columns, a line and «Dirección»: «Más antiguos primero» / «Más recientes primero» for a date, «Menor a mayor» / «Mayor a menor» for a number, else «Ascendente» / «Descendente») and «Restablecer tabla» only with changes, on tables without views. Not drawn when empty (ticket 395).

### Bulk bar

Custom. Appears when rows are selected; over a table it is the top of the table's frame, with the table's background and a line under it, not a second grey band over the grey header (the person, 2026-12-17, ticket 395). Left: «N seleccionados» (bold, `role="status"`) and, once the whole page is chosen, «Seleccionar los 214»; right: secondary small buttons with text for the page's bulk actions, then, after a line, the actions common to every table as icon buttons with a tooltip. No «Quitar selección» here: the header checkbox clears it (ticket 209, replacing the quiet "Clear selection"). An action that asks the server returns a promise: meanwhile its button shows the spinner (an icon-only one, in place of the icon), the others are disabled, and what it returns stays selected, with what was chosen meanwhile (ticket 411). `role="region"` with `aria-label="Bulk actions"`. «Imprimir las marcadas» (`select.print`, ticket 336) is a common action: it opens the browser's own print dialog with a sheet that holds only the chosen rows, always as a table with the columns in sight, under the page's title, how many they are and when; black on white whatever the theme, with no avatars. The rows stay chosen. Rules: [patterns](patterns.md#lists).

### Pager

shadcn `Pagination`, numbered ([ADR-0098](../adr/0098-code-conventions-and-api.md) point 9; ticket 209, 2026-11-28, replacing Previous / Next only).

- Desktop: the count in `--text-2` with `aria-live="polite"` («1–50 de 214»), the «Filas: 50» select (25, 50 or 100), the page numbers (current one `aria-current="page"`) and previous / next arrows, icon-only with a tooltip, disabled at the ends.
- Touch: «Página 2 de 5» and the two arrows, 44 px.
- One page only: just the count.
- «Cargar más» (`ListMore`, ticket 462), for a list by cursor: on the left the rows loaded and what they cover, `aria-live="polite"`; on the right the «Filas: 50» select (desktop only, «Filas por carga») and a small Secondary «Cargar más», which says «Cargando…» with `aria-busy` and ignores clicks meanwhile. With nothing left the button gives way to the text of the end, which takes the focus, and to a Ghost button when the list can reach further. When to use it: [patterns](patterns.md#lists).

## Feedback

### Banners

shadcn `Alert`. Padding 12 16, radius 8, 1 px border, icon + text (title in weight 600 inline) + optional action on the right.

| Variant | Colours | Role | Use |
|---|---|---|---|
| Neutral | `--muted`, `--border` | `status` | Neutral notes |
| Info | `--info-bg`, `--info-border` | `status` | "Visitors may see the previous version for about a minute" |
| Positive | `--pos-bg`, `--pos-border` | `status` | "Published." |
| Negative | `--neg-bg`, `--neg-border` | `alert` | Payment failed, error summary on submit |
| Staff | `--warn-bg`, `--warn-border`, text and links `--warn-text` | `status` | Staff sessions only (D50) |
| Warning | The same amber as Staff | `status` | Offline («Sin conexión…», a `strip`; [notices](patterns.md#notices), note 561). Also what was done only in part («Se ha renovado 1 de los 2 enlaces…»), as an `alert` with its close button. Staff becomes its use |

Three variants are built:

- `Banner variant="negative"`: `role="alert"` and `tabIndex={-1}`, so the page can move the focus to it after a failed submit.
- `Banner variant="info"`: info icon, `role="status"` unless the caller passes its own `role`.
- `Banner variant="warning"` (ticket 411): warning triangle, `role="alert"` unless the caller passes its own `role`.
- `foot` (ticket 829): what is done in the banner itself, 12 under its text: a small button, or the short form it opens in its place. The [notice of a limit](#banners) asks for more in it.

`icon="mail"` changes the variant's icon for an envelope, for a notice about emails.

`strip` modifier: full width, no radius, only a bottom border; used for banners across the top of the main column.

The banner has no floating variant: the [new version notice](patterns.md#new-version-available-d59) is an ink toast (ticket 313).

### Hand-off

Custom (`Handoff` in `packages/ui`, feedback family; ticket 411). A message worKampo does not send, for a person to send by hand, laid out as an email so nothing has to be composed. It exists only while the app sends no email: there is no mode nor variable to choose it.

- **Box.** `role="group"` named by its title, amber (`--warn-bg`, `--warn-border`, `--warn-text`), radius 8, padding 12 16, a paper plane and the title in weight 600: «Envíalo tú: no enviamos emails».
- **Rows.** «Para», «Asunto» and «Mensaje», the name in a 60 px column (over the field on phone) and the value read-only on `--surface` with a `--warn-border` line. The message shows whole, with its line breaks and its link, which is always read left to right. Values can be selected; a long address or subject takes more lines, never cut. On focus, a row shows the fields' ring.
- **Copy.** One icon-only button per row, with its tooltip and accessible name: «Copiar la dirección», «Copiar el asunto», «Copiar el mensaje». The app copies and says it with a toast («Dirección copiada», «Asunto copiado», «Mensaje copiado»).
- **Open.** Under the box, «Abrir en tu email»: a `mailto:` with the three parts already written.
- Every text comes from the app: the component holds none.

### Empty state

shadcn `Empty`. Centred column, gap 12, padding 56 16, 1 px **dashed** `--border-hard`, radius 8, `--surface`. An icon of the context in a soft `--muted` circle, `h2`/`h3` title (ticket 209, 2026-11-28, replacing the logo mark; the logo is for entry and system screens), one paragraph `--text-2` (max 360 px), one action. Copy rules in [content.md](content.md#empty-states). Where it goes (note 561): in a list, in the place of the table's frame ([empty lists](patterns.md#empty-lists)); as the whole content of a page, filling the content area and centred in it with no fixed height ([rule](patterns.md#state-that-fills-the-content-area)); inside a card, with its own padding. Built as `EmptyState` in `@workampo/ui/feedback` (`fills` for the whole-page case; the icon, title, paragraph and action are given); the lists keep their own `ListEmpty`. A tree with nothing under its root yet keeps the root (note 589): `TreeEmpty` in `@workampo/ui/data` draws the root's row with the page background (`--chrome`, the reference row of `ListConfig.reference` ([tables](#tables-and-card-lists)), which has no hover and opens nothing) and, one level in, the slot of the first item in the empty state's look, aligned to the start, with no search, filters or views.

### Skeleton

shadcn `Skeleton`. Blocks shaped like the final content (avatars as circles, text lines at 60–100 % width), gradient `--sk1` → `--sk2`, radius 4, 1.4 s shimmer; it stays grey, since it is the place of content that is coming, not something working. The container has `aria-busy="true"` and `aria-label="Loading"`. How many blocks and when it shows (a panel, a table of 8 rows or 5 cards, never when the page, sort or filter changes): [loading in detail](patterns.md#loading-in-detail). Built as `Skeleton` (the busy region; its blocks show after 300 ms) and `SkeletonBlock` in `@workampo/ui/feedback`, with `SkeletonList` for a list page; the shimmer is the `skeleton-shimmer` utility, timed by `--motion-shimmer`. No animation with `prefers-reduced-motion`. The shimmer keeps its own timing, an exception the [motion rule](patterns.md#motion) keeps. `SkeletonList` is the list page's shape: its toolbar and, in the list's frame, 8 rows (5 below `lg`), as a `table` (head band, round avatars, a column and a pill) or as a `tree` (indented rows, square avatars). `SkeletonPage` is the plain page: its title and a card, for a page that does not say its shape. `delayed={false}` shows the blocks at once, for who has already waited the 300 ms, as [the router does between pages](patterns.md#loading-in-detail).

### Progress and usage bar

shadcn `Progress`. Progress 8 high radius 4; compact usage bar (sidebar "Members 4 of 5") 6 high radius 3. Track `--muted`, fill `--ui`; warning fill `--warn-dot` when close to a limit (≥ 80 %), `--neg` when full. `UsageBar` (`@workampo/ui/content`, ticket 851) is the compact bar, first used in the «Límites» tab of a company's record in the backoffice; Progress is not built. Always show the number in text next to it ("4 of 5"); give the bar `aria-valuenow`/`aria-valuemax` or hide it from assistive tech when the text says the same.

### App loader

Custom (`AppLoader` in `packages/ui`, feedback family). The [logo mark](#logo-mark) in colour, 96 px, centred on `--bg`, with a thin bar under it (2 px by 64 px, `--info`: blue says «working») that grows from left to right and starts again (1.6 s, ease-in-out); it is decorative (`aria-hidden`). Only while there is no layout to draw yet: the first load, after sign-in and when switching company; it appears after about 300 ms. Inside a screen, a skeleton. `role="status"` with `aria-label="Loading"`. With `prefers-reduced-motion` there is no bar, only the logo (ticket 238). The bar keeps its own timing, an exception the [motion rule](patterns.md#motion) keeps. `apps/web/index.html` has a static copy of its markup in `#root`, shown before the bundle runs; its styles are the `app-loader` classes in `styles.css`, not inline, because of the CSP ([patterns](patterns.md#app-shell)). Only that copy waits 300 ms in CSS (`app-loader-delayed`), also with reduced motion; the React one is delayed by `pendingMs`. The static copy's `aria-label` is the app name, because static HTML cannot be translated; the build writes it there ([Brand](README.md#brand)). The backoffice's says its name under the logo (`name`, a large `BackofficeName`), also in the static copy of `apps/bo/index.html`, so nobody takes it for the app (ticket 335).

### Error reference

Custom (`ErrorReference` in `packages/ui`, feedback family). The [error reference](patterns.md#screen-states) of a 500: «Referencia: 7F3K-92QD» followed by a copy button. The reference is in a `<code>` with `dir="ltr"`, `translate="no"` and `user-select: all`, and it may break at any character. The copy button is icon-only (ticket 93, decision 8): the `subtle` button, no text and no border, a border like the secondary's on hover, and a tooltip «Copiar la referencia» that is also its `aria-label`; on touch, where there is no hover, it always has a soft border and a 44 px target; elsewhere it is the small icon-only square. Texts come as props.

- **E1 copied.** Copying uses `navigator.clipboard.writeText` with the reference. For 2 s the icon turns into a check in `--pos` and the tooltip says «Copiada»; a hidden `role="status"` announces «Referencia copiada», and the focus stays on the button.
- **E2 copy failed.** The reference is selected and a line «No se ha podido copiar. Selecciona la referencia y cópiala.» appears under it with `role="alert"`.
- **E3 long reference.** It breaks, and the button moves to the next line.
- Only a reference that matches the format `XXXX-XXXX` (Crockford base32) reaches it: the caller drops anything else.
- The web's 500 loads it lazily, so its tooltip stays out of the entry bundle: a reference only exists when the API answered, so the app's code was loading. Until it loads, or if it fails to, the line shows as plain selectable text without the button (ticket 93).

## Overlays

### Drawer

`Drawer` in `packages/ui` (overlays family; ticket 369), built like `AlertDialog` on the native `<dialog>` with `showModal()`, since Radix's scroll lock breaks the CSP. Width min(480 px, 100 %): 480 on desktop and tablet, full width on phone. `--drawer` background, which is the page's own `--chrome` in light and dark (a layer of the same colour as the body; boxes, tables and fields on it are surfaces, as on the page, and the scrim, the shadow and the start border say it is on top); start border, `--shadow-drawer`, over the `--scrim`, at the end side (the left in RTL). It slides in from its side and the scrim fades in; it closes at once ([motion](patterns.md#motion)). Head (padding 24 24 16, bottom border): the title (`h2`), then the help «?» (always visible) and the link icon (on hover or focus, always on touch), the same title tools as a [page](patterns.md#page-head), the meta line under it, and the close button «Cerrar». Body (padding 24, gap 24, scrolls). Foot (padding 16 24, top border): actions; a «Cancelar» there carries `data-drawer-close` and closes through the same question as «Cerrar». Phone: side padding 16.

Props: `open`, `title`, `avatar` (a record's image, square for a unit, before the title in the head), `meta`, `mode` (`modal`, the default, or `docked`), `onClose` (called once closing is decided), `dirty`, `labels` (the close button and the «¿Descartar los cambios?» texts; texts come as props), `tools` (help and copy, as a page's title tools), `footer` and the body. In `modal`: `role="dialog"`, `aria-modal`, `aria-labelledby` the title; on open the focus goes to the body's first field shown, else its first control, else the footer's (never the head's tools), and on close it returns to the opener; when Chrome closes it and a dialog inside it together (a repeated Esc with no user activation, without a cancel), it reopens and raises that dialog above it again, as it does with a dialog inside it opened together with it; Esc and «Cerrar» close it, with the unsaved-changes question when `dirty`; the scrim does not respond ([closing rule](patterns.md#drawers-vs-dialogs)). In `docked` (Post-MVP, PRD #388): a `role="region"` named by its title, with no scrim or trapped focus. The app uses it through `RouteDrawer` and `useRouteDrawer` (`modules/_core`), which read and write its parameter in the URL and give it its help key and copy link from the route's declaration; another value is another drawer, so a question asked about one record never closes the next.

**Its type** (tickets 453 and 542; [record and form panels](patterns.md#record-and-form-panels)): `type` is `form` (the default) or `record`, and the drawer is the [edit surface](#edit-surface) of what it holds, read-only with `readOnly`. A `form` opens on the first field of its body shown, with the cursor at the end of its text and nothing selected, clean and with no foot; with `saveBar` its foot is the docked [save bar](#save-bar) from the first change (`dirty`), its button submitting the body's `Form` through `saveBar.form` (the form's id), and a read-only form keeps its `footer`; whose «Cancelar» closes through the same question as «Cerrar»; the caller closes it on save. A `record` opens with the focus on its title (`tabindex="-1"`, announced, no ring), never on a field or a control, so looking opens no keyboard on a phone; its data save one by one and its foot carries no bar; it stays open. Closing asks «¿Descartar los cambios?», with «Seguir editando» and «Descartar», only while something is pending: the caller's `dirty` (in a form, anything written), or a piece inside that reports it to the surface (an `AutoField` with a text changed and unsaved, an `EditGroup` with changes), so no screen wires it by hand; with nothing pending it closes at once. A save that answers while the question is open leaves the question until the person answers (a failure or the screen's own dialog may follow). Pressing «Cerrar» from a field keeps the focus in it, so the text is not saved before the question; «Seguir editando» gives the focus back to the field, or to «Cerrar» when the press did not come from a field. Closing gives the focus back to what opened it.

**Walking the list** (ticket 596): a drawer that is only read may take `steps`, two icon buttons before «Cerrar», a chevron up and one down, that go to the record before and after without closing it. Their tooltip says the key, «Anterior · K» and «Siguiente · J»; the keys do nothing while typing in a field, with Ctrl, Alt or Cmd held, or in a dialog over the drawer. At an end of the list, or on a record that is not in it, the button is off. The record that comes starts from its top; its title is announced, and takes the focus when what had it is gone. The address changes without a new step of the browser's history, so Back closes the drawer.

- **E1 a click outside does not close it.** With the drawer open, a click on the dark backdrop leaves it open.
- **E2 Esc closes only the top layer.** With a dialog open over the drawer, Esc closes the dialog and the drawer stays open.
- **E3 closing with unsaved changes asks first.** After changing something in the drawer, the X or Esc shows «¿Descartar los cambios?» with «Seguir editando» and «Descartar»; Esc on that question is «Seguir editando».
- **E1 of ticket 453, a record opens to be read.** The record of a person, opened from its row: the focus is on the panel's title and no field is active.
- **E2 of ticket 453, a form opens on its first field.** The form «Invitar miembros», opened: the focus is on its first field.
- **E5 of ticket 542, closing a record asks only with something pending.** Closing a record with a text changed and Enter not pressed asks «¿Descartar los cambios?»; with nothing pending it closes without asking.
- **E1 of ticket 542, a text of a record saves itself.** In a record, changing «Nombre» and pressing Enter saves it, with the ✓ on the field and the screen's toast with «Deshacer»; the panel's foot shows no bar.
- **E9 of ticket 542, a form drawer ends in its bar.** «Nuevo animal» opens with no foot; the first change shows the docked bar with «Cancelar» and «Dar de alta»; its «Cancelar» asks «¿Descartar los cambios?».
- **E10 of ticket 453, a form closes on save.** «Guardar» on the complete form «Invitar miembros»: the panel closes, the new row is marked and the toast shows (the caller closes it; the row and its flash are [rows that stay](patterns.md#lists-defaults)).

### Dialog

shadcn `Dialog` / `AlertDialog` (destructive confirmations). Max width 480 (480 is for a confirmation or a choice with up to 3 fields; 600 only when the body has a table; a dialog's fields are always one column ([forms](patterns.md#forms)), and a body with more fields than that is a [form](patterns.md#drawers-vs-dialogs) that wants a drawer; note 561), `--surface`, radius 8, `--shadow-modal`, centred over the `--scrim`. Head padding 24 24 0 with title and close; body 16 24 24, gap 16; foot 16 24 with top border, actions right-aligned (secondary, then primary). On phone the same component becomes a **bottom sheet**: anchored to the bottom, full width, top corners 12. Same a11y as the drawer. It grows in (from `sm`) or rises from the bottom (the sheet), and the scrim fades in ([motion](patterns.md#motion)).

`AlertDialog` in `packages/ui` (overlays family) is built on the native `<dialog>` with `showModal()`, with the same look: Radix's scroll lock injects a `<style>` that the CSP (`style-src 'self'`) blocks. Props `open`, `title`, `description`, `actions`, `onCancel` and a body (`children`, for fields such as a reason or DELETE, with the dialog's padding); texts come as props. It never closes itself and has no close button: the caller changes `open`. Without `onCancel` (the minimum version dialog) Esc, the scrim and a click outside do nothing; with it, Esc calls it, and so does a click outside unless the dialog holds a field ([closing rule](patterns.md#drawers-vs-dialogs), ticket 369). `role="alertdialog"`, `aria-modal`, `aria-labelledby` the title and `aria-describedby` the text; the focus goes to the first action and stays trapped. On phone the actions are full width (44 px). It enters as the [motion rule](patterns.md#motion) says for a dialog: it grows from `sm` and rises as a sheet on phone, with the scrim's fade; it closes at once. Used by the [minimum version dialog](patterns.md#new-version-available-d59). `notice` puts a [banner](#banners) between the text and the actions, with the dialog's padding (a count that failed to load, with «Reintentar», ticket 73), and `returnFocus` names where the focus goes when the element that opened it is gone (the row a deactivation took out of the list goes back to the page's title).

`PlainDialog` in `packages/ui` (overlays family; ticket 356, before in the app's code): a modal question that holds a field or a choice («Mover», the name of a view), on the same native `<dialog>`. Props `title`, `closeLabel` (the × beside the title, which calls `onCancel`; «Mover» does not pass it yet), `aside` (a link to somewhere else, at the other end of the actions), `actions`, `onCancel` (Esc), `returnFocus` and the body. It never closes itself. With `closeLabel` and no field inside, a click outside also calls `onCancel`: there is nothing written to lose; and the focus starts at the title, not on the ×, whose tooltip would take the first Esc. `staysOpen` leaves out the click outside always, for a dialog whose choices load after it opens, as «Transferir la propiedad» (ticket 360). When the body is long the dialog takes at most 5/6 of the height of the screen and scrolls, and the title and the actions stay in sight (ticket 732).

- **E1 a dialog with no fields closes with a click outside.** With a confirmation dialog open, a click outside closes it without doing anything; with fields, it does not. A dialog with no «Cancelar» (the new-version notice) closes with neither Esc nor a click outside.
- **E2 a check that failed, inside the dialog** (ticket 73). «¿Desactivar Sede Norte?» whose counts did not load shows the negative banner with «Reintentar» between the text and the buttons, inside the dialog's padding.

### Popover and menu

shadcn `Popover`, `DropdownMenu`. `--surface`, 1 px `--border`, radius 8, `--shadow-pop`, padding 4, min width 200. It enters from its side as the [motion rule](patterns.md#motion) says (unfolds when it opens downwards, rises when it opens upwards) and closes at once. Menu item: 36 high, padding 0 10, radius 6, 13 px `--text-1`; hover / highlighted `--surface-hover` + `--text`; danger item `--neg`; separator 1 px `--border` with 4 px margin. Radio items (saved views) use `menuitemradio` + `aria-checked`. On touch screens (`pointer: coarse`) every item is 44 high.

`Menu` in `packages/ui` (overlays family) wraps the Radix dropdown: `MenuTrigger`, `MenuContent` (aligned to the end, 4 px from the trigger), `MenuHeader`, `MenuItem`, `MenuRadioGroup`, `MenuRadioItem`, `MenuSeparator`. It is non-modal (`modal={false}`): the page behind keeps scrolling, since the modal one's scroll lock injects a `<style>` that the CSP blocks; Esc, a press outside and choosing an item close it.

- Keyboard: Enter, Space or ↓ open on the first item, ↑ on the last; arrows, Home, End and typeahead move; Esc closes and returns the focus to the trigger.
- Header: a non-interactive label (`MenuHeader`, weight 500 `--text`), such as the name and email of the user menu. With `avatar` it shows an [Avatar](#avatars) before the text, and `secondary` adds a second line in 12 px `--text-2` (the email under the name); `tertiary` a third one, the same (the role in the company, «Propietario en Northwind Logistics», ticket 447).
- Radio group: `MenuRadioGroup` has a visible label (weight 500 `--text-2`) that names the `group`; each `MenuRadioItem` is a `menuitemradio` with `aria-checked`, passes its `lang` through and shows a 16 px check on the chosen one. It takes `busy` like `MenuItem`.
- Segmented row: `MenuRadioGroup` with `row` lays its label (with the `icon`, a `MenuIcon`, before it) at the left and its options in a segmented box at the right, one line (the user menu's «Idioma» and «Tema»). Each `MenuRadioItem` is still a `menuitemradio` and takes `tooltip` (equal to its accessible name, 300 ms, none on touch). Keyboard: ↑ ↓ go through every option one by one, ← → move within the group and never leave it, Enter or Space choose and keep the menu open. On touch screens the row is 44 high and the segments 40 × 36.
- Quiet item: `quiet` sets it in 12 px `--text-2`, for small print inside a menu (the version of «Sobre worKampo», ticket 266; the name over it keeps the size and colour of an item).
- Group label: `MenuLabel`, 12 px weight 500 `--text-2`, names a group of items («Legal»); it is not an item and takes no focus.
- Link item: `MenuLink`, an item that is a link to another site. It opens in its own tab (`target="_blank"`, `rel="noopener noreferrer"`) and ends with the external-link icon, so the SPA keeps its state.
- The product: `MenuProduct`, inside a quiet item: the logo at 28 px, the name as the logo writes it and, under it, a line of small print (the version, ticket 830).
- Text to select: `MenuText`, 12 px `--text-2`, plain text the pointer can select (a version after a failed copy); not an item, no focus. `Menu` is uncontrolled unless it gets `open` and `onOpenChange`, for an owner that closes it after an async action or keeps it open when the action fails.
- Not there yet: a `disabled` item with a `MenuTag` («Próximamente») at its end, in `--text-3`. An accepted exception to the rule of few disabled controls (the person, ticket 266): the menu shows its whole structure and the tag says why an item does nothing. It takes no focus and has no link.
- Icons: `MenuIcon` (`help`, the «?» of the page's help, for «Ayuda»; `megaphone` for «Novedades»; `book`, `flag`, `lock`, `document` before the text of an item that opens a page or area; `globe` for the language row, `person` for «Mi cuenta», `logout` for «Cerrar sesión», `plus` («Añadir unidad dentro»), `move` (the four arrows of «Mover…»), `off` (a circle crossed, «Desactivar…») and `reactivate` (a circular arrow, «Reactivar») `shield` («Dar acceso…») and `personRemove` (a person with a minus, «Quitar de la empresa…»), `edit` (a pencil, «Cambiar…») and `remove` (a bin, «Quitar la excepción…») in a record's row menu, `sun`, `moon`, `monitor` for the theme row; `copy`, `check`, `external` after it), 16 px. An item that copies a value (the version) swaps `copy` for `check` in `--pos` and announces the result in a `role="status"` text.
- Danger item: `danger` sets the item, its icon included, in `--neg` («Desactivar…», «Quitar imagen»), after a `MenuSeparator`; what it does is confirmed in an [AlertDialog](#dialog) (ticket 73).
- **✦ is kept for AI** (the person, 2026-12-12; ticket 446): the `spark` icon marks only what the AI does or suggests, when it comes; nothing else uses it, so it keeps its meaning. «Novedades» moved to `megaphone`.
- About button: `AboutButton` (layout family), the platform's ⓘ in the sidebar's top row (ticket 446; before, a row of the foot): an icon button, information icon (a circle with an «i»), 36 px (44 below 1024), `--text-2`, highlighted while its menu is open, with the tooltip and the accessible name «Sobre worKampo». Its menu hangs from it and opens downwards (`--motion-unfold`), in the sidebar, the rail and the side menu.
- Busy item: `busy` disables the item (`aria-busy`) so a second select cannot run the action again, with its spinner in `--info`; the menu stays open and the trigger shows `aria-busy`.
- No inline error: a failed action of the menu shows its notice in the [toast](#inverted-surfaces-toast-tooltip-save-bar), outside the menu, which stays open; the item can be selected again.

- **E1 link item.** A `MenuLink` opens its destination in its own tab without handing over the opener, and a `disabled` item with a `MenuTag` is announced as unavailable.
- **E2 danger item** (ticket 73). In a row's menu «Desactivar…», after a separator, is drawn in `--neg`, also when highlighted; «Mover…» above it keeps the plain colour.

### Person card

`PersonCard` in `packages/ui` (overlays family; ticket 596): a person's avatar that opens who they are, wherever a person is named in a list or a record. The avatar is a button named «Resumen de {name}», with a 44 px touch area; the card is a popover beside it, 288 px wide, `--surface`, 1 px `--border`, radius 8, `--shadow-pop`, padding 16, kept inside the window; in a low one what it says scrolls inside.

- **It opens** 350 ms after the pointer rests on the avatar, or at once with a press, Enter or Space. By hover it goes 150 ms after the pointer leaves the avatar and the card; pressed, it stays until a press outside, Esc, a scroll or the focus leaving. Esc closes only the card, not the drawer under it, and gives the focus back to the avatar; opened by hover it never took it, so the focus stays where it was. With the focus in the card, K and J do not walk the list of the drawer under it. One card at a time.
- **What it says** (`PersonSummary`): avatar, name and roles with their unit; the state, a badge without its dot; the email with its copy button, only for whoever may see it; and a foot with where else to go. What is not known is not there, with no gap. Its content mounts when it opens, so the app asks for the data then.
- **Who has none**: a deleted account («Cuenta eliminada»), a unit and the company, whose name already says what they are: their avatar is not a button. Who left the company has one with their name and «Quitado».
- In a row that opens a record, a press on the avatar or on the card does not open the row.

- **E1 by hover, press and keyboard.** Each of the three opens the card of the same avatar.
- **E2 Esc.** With the card open over a drawer, Esc closes the card, the focus is on the avatar and the drawer stays.

### Command palette

shadcn `Command` inside a `Dialog`. Opened with Ctrl K (Cmd K on macOS), or the Search item of the sidebar or the side menu. It grows in like a dialog ([motion](patterns.md#motion)). Panel max width 600, radius 8, `--shadow-modal`, 96 px from the top (12 px on phone). Input 52 high, 15 px, search icon at the left, placeholder "Search pages, members, actions…". Groups with overline headings: Pages, Actions (actions can show their shortcut as kbd). Footer hint: "↑↓ to move · Enter to open · Esc to close". First result highlighted. `role="dialog"`, `aria-label="Command palette"`.

### Inverted surfaces: toast, tooltip, save bar

Ink background (`--text`) with `--bg` text, so they read as system feedback in both themes.

| Component | shadcn | Spec |
|---|---|---|
| Toast | custom (`Toast` in `packages/ui`, feedback family; the app's `ToastProvider` and `useToast`, ticket 266) | Built in ticket 266 with a popover, so it sits above the modal side menu. One at a time: a new one replaces the shown one. A success goes after 4 s (one with something to press, as «Deshacer», after 8 s, [removing and undoing](patterns.md#destructive-actions)), an error after 8 s with a close button; hovering or focusing it holds it, Esc closes it, no motion ([motion rule](patterns.md#motion): toasts do not move). Success is `role="status"`, error `role="alert"`; the icon takes the tone of the opposite theme. A third tone, `info` (ticket 313), is for something the page offers, neither a result nor an alarm: the reload glyph in the toast's own ink, no role (its owner puts it inside an always-present status), its action as the text button and no close button; the [new version notice](patterns.md#new-version-available-d59) uses it, and it stays until its action is taken. Bottom centre, 24 from the bottom, max width 440, padding 12 16, radius 8, `--shadow-float`. An icon (success: a `--pos` check; error: a `--neg` icon; partial failure: `--warn`, [patterns](patterns.md#feedback-and-status-colour)), one line + optional action: one text button (`action` with a label and `onAction`, e.g. «Reintentar» or "Undo", underlined, weight 600) before the close button; the error toast with an action lasts 8 s, like any error. Not for errors that need action: use a banner or inline error |
| Tooltip | `Tooltip` | 12/16, padding 6 8, radius 6, below the trigger and centred with 6 px gap. It places itself by measuring the room (ticket 542, [ADR-0104](../adr/0104-how-editing-saves.md); mockup `data-tip-pos` in `screens/shared/themes.js` and `ds.css` @ fbe4943), with Radix's collision handling and `collisionPadding` 8: when it does not fit centred it slides along the control towards the inside, or flips above, 8 px from the edge of the screen; the screen, a drawer or a scrolling box never cuts it, and no screen sets its place. A segment's tooltip (`Segmented`, the menu's segmented row) opens above it (`side="top"`), so it does not cover the row below, and never on touch (`hideOnTouch`). None in the shell's rail, which unfolds with the names. Shown on hover and keyboard focus, after 300 ms, and with a press on a text that only informs, not a control (`openOnPress`: a short date, «+2»; ticket 462), with no motion ([motion rule](patterns.md#motion)). Mandatory on icon-only buttons and on buttons with a short text («Ver todo →»); it says what it does or where it goes, in the same text as the `aria-label`, and never holds something found only there. For a cut name, it shows the full text only when the text is cut (the shell's company name) |
| Save bar | custom (`SaveBar`, tickets 453 and 542) | Its text + «Cancelar» (outlined in `--bg`) + its button (filled `--bg`, text `--text`), in two sizes: a create form's, floating at the end of a page or docked in a drawer's foot, and a group's, under the group: [save bar](#save-bar) |

## Layout

Toast examples:

- **E1 success.** A `role="status"` line with no close button.
- **E2 error.** A `role="alert"` line with a close button.
- **E2b action.** An error with an action shows its text button before the close button; choosing it runs the action.
- **E3 top layer.** It is shown as a popover, above the page.
- **E4 inside a modal.** With a modal dialog open (the side menu on a phone), it is mounted inside that dialog, so it is announced and its close button works.
- **E5 width.** It is never wider than 440 px nor than the visible width minus 16 px on each side; a longer text wraps.

### App shell

Custom (`AppShell` in `packages/ui/src/layout/app-shell/`); the side menu is a native `<dialog>` with `showModal()`, like `AlertDialog`, because Radix's scroll lock breaks the CSP. Layout and behaviour: [patterns](patterns.md#app-shell). It takes slots (`company`, the header; `home`, the Inicio link; `tools`, the end of the top row, with the optional `notifications`, `about` and `search` in that order; `nav`; `user`, the foot; `topbar`) and renders them in the sidebar, the rail and the side menu; its pieces read where they are. No piece has a tooltip in the rail: hover unfolds it with the names.

- `CompanyLink`: avatar and name (13/16 weight 600), the company alone; a 44 px button, the trigger of the `CompanySwitcher`, with «⌄» after the name (none on the rail). The name takes the whole width, is cut with an ellipsis (only before the header button while it shows) and has its `tooltip` always: the name and the role («Northwind Logistics · Propietario»). The backoffice brings its own header (logo, «BO», the staff role; ticket 335).
- `CompanySwitcher` (ticket 447): changing company from the shell; it knows nothing of the API. It takes the rows (`key`, name, role, avatar, the link and whether it is the current one) and the labels. With fewer than two rows, or while they have not arrived, it is a `CompanyName`: the avatar and the name where `CompanyLink` has them, with the same tooltip, but a text with no «⌄» and no focus. In the sidebar and the rail a `Menu`: under the header, 264 px, unfolding downwards (`--motion-unfold`), or beside the rail, aligned to the top; in the side menu an inline disclosure under the company that pushes what is below (`--motion-section`), «⌄» turning while open. Rows of at least 44 px are links (avatar, the name on one line, the role under it in 12 px `--text-2`; ✓ in `--ui` and `aria-checked` on the current one); name and role cut with an ellipsis, `dir="auto"`, the full name in the row's accessible name. From 8 rows a search box at the top (case- and accent-insensitive, its letters never move the menu's typeahead); «Ninguna empresa coincide» is a status region. On open the focus goes to the current row or the search box; the disclosure's rows take the menu's keys too (↑ ↓, Home, End; Escape folds them back onto the company; Tab folds them). In the side menu the rows scroll inside at most half the window. Behaviour: [patterns](patterns.md#app-shell).
- `HomeLink`: Inicio at the start of the top row: a `NavItem` (below) that takes the row up to the tools, with the same mark at the edge of the menu, past them (ticket 729). Routers wrap it.
- `NavSection`: a section of the list: a button with icon, label, `aria-expanded` and a chevron at its end, and its `options` (only those the person can open; with none it renders nothing) as text-only `NavItem`s indented to its text. `open` is what the person chose (remembered); without it the section is open only when it holds the current page. Closed with the current page inside, it carries the current mark. It peeks with the mouse (300 ms in, 250 ms out), never calls `onOpenChange` for a peek, and unfolds and folds with `--motion-section`. On the rail, a `NavItem` link to the option marked `landing`, or to its first one. `count` (ticket 829): what waits in all its options, before the chevron and only while it is closed; open, each option carries its own.
- `useShellMemory(scope)` and `clearShellMemory()`: what the browser remembers of the menu (collapsed, and the sections opened or closed with a click) under `workampo:menu:<scope>`, read synchronously and validated; `clearShellMemory()` removes every key of the menu and the old `workampo:sidebar` ([patterns](patterns.md#app-shell)).
- `RecentSection` and `useRecentPages(scope)` (tickets 448 and 529): «Recientes», the `recent` slot of the foot, above the user. `RecentSection` is a `NavSection` with a clock icon (`label`, `icon`, `options`, `open`, `onOpenChange`): a row with the icon, «Recientes» and the arrow, and the pages indented below with no icon, never current (the list leaves out the page you are on) and so with no mark; it has the fold, the 36 px rows (44 in the side menu and on touch) and the `--motion-section` effect of a section; open unless the person closed it (`open` undefined is open; the app keeps it in `useShellMemory` under `recent`, as for the sections); with no page, and on the rail, it renders nothing; choosing a page closes the side menu. `useRecentPages` keeps the ids of the last 8 pages opened, latest first, in `workampo:menu:recent:<scope>` (the scope of `useShellMemory`), so `clearShellMemory()` forgets them; which three show, their names, icons and who can open them is the app's ([patterns](patterns.md#app-shell)).
- `NavItem`: 36 / 44 high, radius 6, 16 px icon and label, icon in `--text-2`; no background, at rest, on hover or current. Current: label weight 600, label and icon in `--text`, `aria-current="page"`, and a 3 × 16 px `--ui` mark flush with the edge of the sidebar, the rail or the side menu, outside the item's padding and rounded inwards. Hover: the same mark in `--nav-mark` (ink at 28 % in light, white at 32 % in dark). In the rail, a 40 px square with the label visually hidden. `count` (ticket 829), `{ value, label }`: how many wait for somebody inside, at the end of the row, in a 20 px round pill, `--info-bg` / `--info`, 12 px weight 600, «99+» past 99; in the rail, an 8 px `--info` dot on the icon. It is work to do, not something unread, so it is not red, and it goes when it is done, not when it is looked at. Its `label` («2 piden más») is read after the name. Routers wrap it (`createLink(NavItem)`). Only navigation items work this way: the collapse button, the company and the user are buttons and keep their `--nav-hover` background (ticket 215).
- `UserButton`: avatar, name and email; with no name the email takes its place, without a second line. A 44 px square with the avatar in the rail; `aria-busy` while signing out. Last in the sidebar and the side menu; its menu opens upwards there and in the rail, which unfolds while it is open. On the [card screens](#card-screen) with a session the account is the avatar alone at the right of the top bar (ticket 280, round 6): a round 36 px button (44 on touch) with a 28 px avatar, highlighted on hover and while its menu is open, its accessible name with the email and the email in a tooltip; its menu, 272 px wide, opens downwards aligned to its end edge, its header with the email cut with «…» (`dir="auto"`).
- `TopbarCompany`: avatar and name in the topbar, not a focus stop.
- Header button: a quiet icon button at the end of the header, one button that changes with the state, with `aria-keyshortcuts="Control+\"` and its name and «Ctrl \» (or «⌘ \» on macOS) in the tooltip: the crossed pin «Soltar menú lateral» on the pinned sidebar, shown with the mouse over the sidebar or the focus inside, always on touch; the pin «Fijar menú lateral» on the floating rail; with `hover: none`, «Desplegar menú lateral» under the company avatar in the rail. Ctrl + \ does the same from anywhere at ≥ 1024, never with Alt or AltGr, and not while a modal dialog is open.
- Top row: `HomeLink` at the start and the tools at the end; a column on the rail; 44 px in the side menu.
- List: the only part of the sidebar that scrolls, with the thin bar of `.sidebar-scroll` (`styles.css`), shown with the mouse or the focus inside, always on touch.
- Pinned sidebar and rail: the page's own `--chrome`, no border, and `--shadow-sidebar`, a medium blur of about 20 px at its end edge (`--shadow-sidebar-rtl` in RTL; ticket 215). The main column leaves at least 24 px between that edge and its content.
- Rail: 64 px; floats to 256 px over the page with `--shadow-drawer-start` on hover or focus, held open while a menu inside it is open ([patterns](patterns.md#app-shell)).
- Topbar (< 1024): 56 px, menu button, `TopbarCompany` and the notifications slot; no user.
- Side menu: 280 px, `--chrome`, end border `--border`, `--shadow-drawer-start` (`--shadow-drawer` in RTL), over the `--scrim`; named by `aria-label`, with no visible title. The expanded sidebar's content with «Cerrar menú» in the header and the user at the bottom; its sections do not peek. Esc, the scrim, its close button, choosing an item and a swipe towards its edge of more than 60 px (pointer events, `touch-action: pan-y`) close it. While a modal `<dialog>` is open the page behind does not scroll (`html:has(dialog:modal)` in `styles.css`).
- `<main id="content" tabindex="-1">`: max 880 px; a page with a table asks for its columns' width with `usePageWidth`, from `--page-table` (1280 px) up to the screen (ticket 395).

### Skip link

Custom (`SkipLink` in `packages/ui/src/layout/`). The first focusable element of a layout, visually hidden until focused; then fixed 16 from the top and start, `--surface`, radius 8, padding 8 16, weight 500, `--shadow-pop`. Links to the target id (`#content`).

### Page

Custom (`Page` in `packages/ui/src/layout/`). A page inside the app shell: its `h1` (`--text-title`, 26 / 32 px, 24 / 30 on touch screens, weight 600, tracking -0.02em, `--text`, `dir="auto"`, breaking long names anywhere) and its content stacked 24 apart; `align="start"` keeps the content at its own width (a lone action). Its [head](patterns.md#page-head) (26 / 24 px title, `meta` line, `actions`) is built (ticket 73); a [home](patterns.md#home) has `over` the title its date and `under` it the person's role (ticket 770). It grows to fill a flex parent's height (`grow`), the base for a [state that fills the content area](patterns.md#state-that-fills-the-content-area).

- **Title tools** (ticket 359; `prototype` @ bb85221, `screens/shared/_PageLink.dc.html`). After the title, outside the `h1` (its accessible name stays the title), 6 px apart: the help «?» and the [copy button](#copy-button) of the page's link. Both are 32 px `quiet` icon buttons (44 on touch) with a negative block margin, so they never make the title's line taller. The app gives them through `TitleToolsProvider`, from the route ([patterns](patterns.md#page-head)); with none, or before the title arrives, nothing is drawn. `CardScreen` draws the same by its title.
  - **E1 help always shown.** The «?» is a link that opens the page's help in a new tab, with the tooltip «Ayuda sobre esta página»; it is always visible, since whoever needs help does not know it is there.
  - **E2 link on hover.** The link icon shows while the pointer is on the title row or it has the focus (a 120 ms fade, none with reduced motion), and always without hover (`hover: none`: phone and tablet).

### Card screen

Custom (`CardScreen` in `packages/ui/src/layout/`). The layout of the [card screens](patterns.md#public-pages-and-auth): sign in and its code, choose and create a company, accept an invitation, return from checkout.

- Anatomy (ticket 280, round 6): three rows at full height on `--chrome`. The top bar (`header`), 72 px high (56 on phone), no border, 24 px from the screen edges (16 on phone): the `Logo` at the left (the 36 px mark and the name at 20 px, 30 and 18 on phone, 12 px apart, 10 on phone; the name in `--text-1` with «wor» in weight 400 and «Kampo» in 600) and `actions` at the right. The middle (`main`), which takes the rest: one `Card` 384 px wide at most with a thin border, 8 px radius, 20 px padding and 20 px between its parts, the screen's `h1` title at 20/28 semibold, then its task; centred, with 16 px of padding at the sides and on top (8 on top on phone) and 32 px below (24 on phone). The `footer`: centred, 12/18 `--text-2`, padding 16 24 24, balanced wrapping; the links to the published legal texts are underlined in the same colour.
- Props: `actions` (the language selector without a session, the account button with one; none on `SystemPage`) and `legal` (the footer's text). On «volver del pago» the bar shows the company instead of the worKampo logo: its 32 px company avatar and its name, as in the sidebar header, and the company leaves the card (round 6). The account button keeps its 44 px place while it loads. The button (`AccountBarButton`, ticket 313, the person, 2026-12-07) is not just the avatar: avatar, name and email, and a chevron down, like the sidebar's `UserButton`, 44 px high, radius 8 (the person, 2026-12-07: «8 px, como el prototype»; `--nav-hover` on hover and while its menu is open); with no name the email takes its place. On a phone only the round 44 px avatar shows, and the name and email stay as its accessible name. Its menu is the same; «Mi cuenta» opens on the [bar screen](#bar-screen).
- `dot` (ticket 729; today `/login` and `/login/code`): the logo's [orange dot](patterns.md#the-orange-dot) after the title, 6 px on its baseline as in the mockup, `aria-hidden`.
- `titleAvatar` (ticket 412, accept an invitation): the 48 px avatar of who the card is about before the title, which is centred beside it; a long name breaks and grows downwards. What happened goes under it as an `h2`, 16 px semibold; a link that names no company has it as its `h1`, with no avatar.
- `CardScreenClose` (ticket 435; only the `/login` card), the last of its children: an X at the card's top right, back to the landing (`/`), with a full navigation since the landing is not a screen of the app. The `quiet` icon button (32 px, 44 on touch) with its centre 30 px from both edges, as in the mockup, its name («Cerrar») also the tooltip. It comes last in the tab order of the card, after its task.
- Sizes: when the card does not fit between bar and footer it starts at the top and the page scrolls (`justify-content: safe center`).
- Accessibility: the bar is the `banner`, the card sits in `main`, the footer is the `contentinfo`; the title is the page's only `h1`, and the tab order is the bar, the card, the footer.

### Bar screen

Custom (`BarScreen` in `packages/ui/src/layout/`, ticket 769). A whole [page](#page) outside any company, today only Mi cuenta at `/account`: the top bar (logo and account button) and the legal footer of the [card screen](#card-screen), with no side menu, and between them the page in the column of the app shell (880 px at most, 32 px at the sides, 12 on phone) instead of a card.

### Error block

Custom (`ErrorBlock` in `packages/ui/src/layout/error-block/`, ticket 103). What a [system page](#system-page) says, but inside the app: the in-app 403 and 404 ([no access](patterns.md#screen-states)). As a page (`framed`) it is the card of the card screens (384 px at most, 8 px radius, 20 px padding and between its parts) centred in the content area, with no top bar, the menu around it and the action at full width. Inside a drawer it is plain, left-aligned, 512 px at most. Anatomy: the 40 px icon in a tinted circle (`aria-hidden`; amber lock for the 403, blue compass for the 404) beside the title at 20/28 semibold, the text in `--text-2` (long words break), the meta line («Error 403») and the action.

```tsx
<ErrorBlock status="warning" title={…} body={…} code="Error 403" actions={<HomeLink />} focusTitle />
```

- `level`: `h1` for a page, `h2` inside a drawer. `focusTitle` moves the focus to the title on mount (`tabIndex={-1}`, no outline): the page reached with no task to start; a drawer keeps its own focus.
- The pages and drawers that use it say nothing taken from the URL; the company's name is wrapped in `<bdi>`.
- **E1 anatomy.** Icon in a tinted circle, title, text, meta line and action, with no card around it (inside a drawer).
- **E2 as a page.** `framed`: the card of the card screens, centred in the content area (the shell's `main` grows to fill it), with the action at full width. The container grows (`grow`) with `items-center-safe` and a floor of 24 rem (`min-h-96`), never a made-up height: the rule is [a state that fills the content area](patterns.md#state-that-fills-the-content-area).
- **E3 focus.** `focusTitle` moves the focus to the title on mount, and only when asked.
- **E4 heading and tint.** `level` sets `h1` or `h2`; `status` sets the amber lock or the blue compass.

### System page

Custom (`SystemPage` in `packages/ui/src/layout/`). The [system pages](patterns.md#screen-states) (404, 500) on the `CardScreen` layout, outside the shell: the top bar with the logo and nothing at its right, the 384 px card and the legal footer «© {year} worKampo · Términos · Privacidad». Inside the card, no logo (ticket 93, decision 7): the `h1` with a status icon at its left (40 px, in a circle tinted with the [status colour](patterns.md#feedback-and-status-colour) of what happened, `aria-hidden`; ticket 280), the text in `--text-2`, the meta line («Error 404», «Error 500») with the reference under it on a 500, and the actions stacked at full width. No language selector nor account: at the root the app does not know whether there is a session. Texts come as props; the web's pages and the root's `errorComponent` and `notFoundComponent` are in the entry bundle, never `lazy()`, so a failed code load still paints its own 500. `status` is `negative` (red, the 500), `info` (blue, the 404) or `warning` (amber, the lock of «Ya no tienes acceso en …», ticket 73); `code` is optional (a page with no error number leaves the meta line out), and `help` adds a centred 12 px `--text-2` line after the actions (what the person can ask for).

```tsx
<SystemPage
  title={t('system_pages.not_found.title')}
  body={t('system_pages.not_found.body')}
  code={t('system_pages.not_found.code')}
  actions={<HomeLink />}
/>
```

- **E1 not found.** A path outside `/c/$slug`, or with a session a company that does not exist or is not the person's (the same page for both), shows «Página no encontrada», «La dirección puede estar mal escrita o la página se ha movido.» and the meta line «Error 404», with one action, «Ir al inicio»: a link to the fixed `/home` (the app's entry; `/` is the landing) styled as a secondary button, never built from `returnTo` or any other parameter. No «Atrás», since the history may come from outside the app. Tab title «Página no encontrada · worKampo». For the routes of a company the 404 is the [error block](#error-block) inside the shell, not this page ([where the 404 goes](patterns.md#where-the-404-goes), note 561).
- **E2 something failed.** When the server fails loading a page, «Algo ha ido mal», «Ha fallado algo por nuestra parte. Vuelve a intentarlo en unos minutos.», «Error 500» and, when the server gave one, its `ErrorReference` («Referencia: 7F3K-92QD»). Actions: «Reintentar» (primary, reloads the page) and «Ir al inicio» (secondary). A failure with no server reference (render, network, code load) shows no reference line; none is made up in the client. Tab title «Algo ha ido mal · worKampo».
- **E3 full screen on a phone.** On a phone the page has no shell, the background fills the screen and the card is the card screens' one; its controls are 44 px.
- **E4 a company with no access left** (ticket 73). «Ya no tienes acceso en Northwind Logistics» wears the amber lock, has no «Error» line, and the hint «Pide a un administrador que te dé acceso en otra unidad.» goes centred under «Ir a mis empresas». «Ya no estás en Northwind Logistics» (ticket 414) is the same page with its own texts.
- **Nothing from outside.** The pages never repeat the path, query, slug or a server text (`error.message`, stack); a foreign company and a missing one get the same page.
- **Focus.** On mount the focus goes to the `h1` (`tabIndex={-1}`); the tab order is the copy button, «Reintentar», «Ir al inicio».
- Dark: the dark tokens. Reduced motion: there is no animation.

## Brand

### Logo mark

Custom (`LogoMark` in `packages/ui`, brand family; `size` in px). The colour logo (`logo-color.svg` in [brand/](brand/)) inlined as an SVG: transparent with the K cut out, so it works on light and dark. Sizes: 36 px in the `Logo` of the card screens' bar, next to the name (30 on phone), 96 px in the [app loader](#app-loader) (ticket 238), and 28 px, `tight` (without the air around the circle), in the last line of «Sobre worKampo» (ticket 830), and 32 px in the head of the backoffice's menu and its topbar, where the app has the company (ticket 335); no longer in empty states (ticket 209). Decorative: `aria-hidden="true"`, the text next to it or the loader's label carries the meaning. Only in those platform moments: in the pages of a company its orange dot would read as a warning (`--warn`) or a notification.

### Backoffice name

Custom (`BackofficeName` in `packages/ui`, brand family). The product's name with «BO» in an amber pill (`--warn-bg`, `--warn-text`), so nobody takes the backoffice for the app: 16 px in the head of its menu (`BackofficeHeader`, with the person's role below) and in its topbar (`TopbarBackoffice`), and `large`, 24 px, in its [loading screen](#app-loader). The two letters are `aria-hidden`: what is read is `label`.
