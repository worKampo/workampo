# Patterns

How components combine into screens. Component details are in [components.md](components.md); copy rules in [content.md](content.md).

## App shell

`AppShell` ([components](components.md#app-shell)) is the layout of `/c/$slug`: every company page renders inside it, "Page not found" too, with no item current. The shell lays out the same on every device: the page shows only what it needs, and everything else is in the sidebar, with the user at its bottom (ticket 196).

| | Sidebar (desktop) | Rail (desktop, collapsed) | Tablet and phone (< 1024) |
|---|---|---|---|
| Company | Top of the sidebar, with the collapse button in the same row | Avatar at the top of the rail; on hover the rail unfolds with the name and «Fijar menú lateral» | In the topbar |
| Search | In the sidebar, a field that grows with the magnifier, «Buscar» and `Ctrl K` / `⌘K` | Magnifier icon | In the side menu, in the same row as the bell |
| Notifications | Bell icon button at the right of Search, in the same row, with a red count | Icon below the magnifier with a red dot | Bell in the topbar, with a red dot, and in the side menu's Search row |
| User | At the bottom, with the account menu | 44 px avatar at the bottom; its account menu unfolds the rail and opens upwards | At the bottom of the side menu, the account menu upwards |
| Topbar | None | None | Menu button, company and bell; no avatar |

**The shell shows only what exists.** An item whose PRD has not shipped is not rendered, not hidden by CSS. In the MVP: the company, Home and the user. The shell has places for search and notifications, but they render only when their feature exists; Public page, Settings, plan usage, trial, Help and My account wait for their PRDs too.

**Desktop (≥ 1024)**: a sidebar of 256 px or a rail of 64; no topbar, so the page starts 24 px from the top. Top to bottom (company app):

1. **Company row**: the company button and the collapse button. The company button has the company logo (the [Avatar](components.md#avatars) initials palette), name and the user's role under it; it links to `/companies`, the company picker, and the shell does not load the company list.
2. **Search** (kbd `Ctrl K` / `⌘K`) and **Notifications** (count): come with their PRD. They share **one row** (ticket 313, the person, 2026-12-06), in the sidebar and in the side menu: Search is a field that grows, with only a border (no fill, so it does not stand out over the menu), the magnifier, «Buscar» and `Ctrl K`; at its right the bell, an icon button with the red unread count, tooltip «Notificaciones» and the name «Notificaciones, 3 sin leer». In the rail the two icons stack, the bell with the red dot. The shell draws the row only when it has the `search` or `notifications` slot, and lays them out itself (`AppShell`); the features bring their own pieces.
3. **Main nav** (`<nav aria-label="Main">`): exactly **Home**, **Public page**, **Settings** (Public page and Settings come with their PRD).
4. **Foot**: plan usage bar ("Members 4 of 5"), trial row with Upgrade link, Help (these three come with their PRD) and the **user button** (avatar, name, email) last.

Backoffice: same shell and style. Company button shows the product with a STAFF tag; nav: Companies, System health, Audit log; no usage or trial rows.

- **Sidebar edge**: the pinned sidebar and the rail share the page's background, with no border; a soft shadow (`--shadow-sidebar`) separates them. The floating rail and the side menu keep their stronger `--shadow-drawer-start`, so the shadow tells how far above the page the menu sits (ticket 215).
- **Active item**: no background. The label in weight 600, label and icon in `--text`, `aria-current="page"`, and an ink mark of 3 × 16 px flush with the sidebar's edge; hover shows the same mark, softer. The same in inner items, the rail (icons only: the current one in `--text`, the rest grey), the floating rail and the side menu, whose end edge carries the mark. It never relies on colour alone (ticket 215, replacing the tint of ticket 196).
- **Rail**: icons only. Labels are visually hidden, not removed, so each item keeps its accessible name; no tooltips. An icon navigates with one click, without waiting for the rail to unfold. The choice is stored per browser in `localStorage` (`workampo:sidebar`) and the sidebar starts expanded. Per user arrives with My account (Post-MVP).
- **The rail unfolds on hover**: after about 300 ms with the mouse over it, it unfolds to 256 px floating over the page, with `--shadow-drawer-start`; the page does not move. It folds 300 ms after the mouse leaves. With reduced motion it appears without animation, as the [motion rule](#motion) asks; its own timing is an exception the rule keeps.
- **Pin and collapse**: one button in the company row that changes with the state. On the floating rail it is «Fijar menú lateral»: the sidebar stays expanded and pushes the page. In its place, the pinned sidebar shows «Plegar menú lateral».
- **Keyboard on the rail**: the rail unfolds when the focus enters it with Tab, and folds when the focus leaves or with Esc. After Esc it stays folded until the focus leaves the rail. Only keyboard focus holds it open: a click leaves the focus inside, yet the rail folds when the mouse leaves.
- **Held open by its menus**: while the account menu or the notifications panel is open the rail does not fold; it folds when they close. With the account menu open, the first Esc closes only the menu.
- **Touch screens on desktop** (`hover: none`, such as a landscape iPad): «Desplegar menú lateral» stays visible under the company avatar, the only case with a button. It opens the floating rail with «Fijar» inside, like hover; a tap outside, Esc or choosing an item folds it, as in the side menu. «Fijar» and opening or closing a section do not. With a mouse, choosing an item leaves the rail as it is.
- **Tablet and phone (< 1024)**: no sidebar, no rail and no collapsed state. **Topbar** 56 px, sticky, on `--chrome`: menu button, company logo + name, the notifications bell when it exists; no avatar. The menu button opens the **side menu**.
- **Side menu**: 280 px from the start edge, `--shadow-drawer-start`, over the scrim; it slides in from that edge and the scrim fades in ([motion](#motion)); a modal dialog with exactly the content of the expanded sidebar, with Search and Notifications in one row; the bell also stays in the topbar. «Cerrar menú» sits in the company row, where the collapse button is on desktop; the user is at the bottom, and its account menu opens upwards. On open the focus goes to the company link and stays trapped inside; on close it returns to "Open menu". It closes with Esc, the scrim, the close button, choosing an item, or when the window reaches 1024 px. Controls are 44 px.
- **Short windows**: the company row and the user stay fixed and the middle (Search, Notifications, the nav and the future foot rows) scrolls.
- **Safe areas**: `apps/web/index.html` sets `viewport-fit=cover`, so `env(safe-area-inset-*)` has a value. The topbar adds the top inset and both sides, the page both sides, and the side menu the top, the start side and the bottom one under the user.
- **Tab order on desktop**: "Skip to content", company, collapse or pin, Search, Notifications, the nav, «Sobre worKampo», the user and the page.
- **Background**: flat `--chrome` in light and dark, the main column too, so the whole page is grey in light and warm dark grey in dark. Cards, tables, panels and popovers sit on `--surface`.
- **Areas**: the area tree selector (ticket 73, [ADR-0072](../adr/0072-organization-units-and-scoped-roles.md)) is not in the shell. It goes in the head of each page scoped to a unit; company pages do not show it. The sidebar stays the company's.
- **Long names**: one line with an ellipsis. In the expanded sidebar the tooltip of the company and user names appears only when the text is cut, on hover and on focus; the accessible name is always the full one. Every name has `dir="auto"`.
- **Accepted departures from the mockup**: no chevron on the company button.
- **User menu (MVP)** (tickets 94 and 279): only what is personal. A non-interactive header with the avatar, the name and the email (the email alone when there is no name), a separator, «Mi cuenta» disabled with the tag «Próximamente» (until i#99), a separator, the «Idioma» and «Tema» rows, a separator and «Cerrar sesión», which goes to `/login`. On the [card screens](#public-pages-and-auth) with a session (ticket 280) the same menu opens downwards from the avatar at the right of the top bar, without «Mi cuenta» and its separator, since there is no company. Each row has its icon and visible label at the left and a segmented control at the right. Every notice of the menu goes to the [toast](components.md#inverted-surfaces-toast-tooltip-save-bar), never inline in the menu, and the menu stays open: while signing out the item is busy, and a failure shows the error toast and the item can be chosen again. Keyboard and sizes: [Popover and menu](components.md#popover-and-menu).
- **«Sobre worKampo»** (ticket 266): the entry for what is of the platform, not of the account or the company. A row (`AboutButton`) in the sidebar foot, above the user and separated from it by the user's own border; in the rail an icon between the nav and the user; in the side menu the same row at 44 px. The user menu keeps only options of the personal account; the company's things go in the nav; this menu holds what is the app's. The name is `APP_NAME` as plain text («Sobre worKampo», no bold or other detail on the product name). The row is not a page, so it is never marked current.
  - **Content, in this order**: help actions («Ayuda», «Novedades», «Informar de un problema»), a separator, the «Legal» group («Privacidad», «Términos»), a separator and, always last, the web version: «Versión del 4 dic 2026 · 3fa9c1e07b2d» (the date in the language of the app, the hash whole). New items go above the version. About eight rows at most; past that a group links to an index page.
  - **Version**: selecting it copies the hash, the menu closes with the focus back on the row, and a [toast](components.md#inverted-surfaces-toast-tooltip-save-bar) says «Versión copiada» outside the menu. Without a clipboard an error toast says so and the version text can still be selected. A build with no date (the dev server) shows no version line.
  - **Links** go to the public site, which has its own pages (`/docs`, `/docs/changelog`, `/legal/*`, with the language in the path); they open in another tab. Only «Novedades» exists today; the others are disabled with the tag «Próximamente» until their page exists.
  - **Menu**: opens above the row, as the user menu does, in the sidebar, the rail and the side menu.
- **«Idioma» group** (tickets 94, 279 and 304): a segmented row with its visible label «Idioma» and EN · ES · CA, each option named in its own language with its `lang` (English, Español, Català) and a tooltip equal to that name, in the order of `LANGUAGES`; the active one is checked. Choosing another keeps the menu open and the option busy (spinner, `aria-busy`) while the texts load and the account saves it; when both succeed the app switches without a reload, the open menu included, and the focus stays on the option. There is no success toast: the change already shows. Either failure goes back to the previous option and shows the error toast «No se pudo cambiar el idioma» with «Reintentar» (it asks for the same language again), outside the menu. Choosing saves when the option differs from the account's own language, so a language shown by the company's default is saved too; choosing the account's own does nothing. With a session the choice goes only to the account, never to the language cookie. Past 5 languages it becomes a `Select`, together with the [language selector](#public-pages-and-auth) of the card screens.
- **App loader**: only while there is no layout. A static copy lives in `#root` of `apps/web/index.html` (React replaces it on mount) and the [AppLoader](components.md#app-loader) is the `pendingComponent` (`pendingMs: 300`) of the root route and of `/c/$slug` only. The static copy's `aria-label` is the app name, written by the build, because static HTML cannot be translated. Inside a page, a skeleton.
- **Theme before first paint**: `apps/web/public/theme.js`, a classic synchronous script in `<head>`, sets `.dark` from the choice kept in the browser (`localStorage`, key `workampo:theme`: light, dark or system) and, for «system», from `prefers-color-scheme`, following its changes. «System» is the default, also for a missing or invalid value. The «Tema» row of the user menu changes it at once; it stays in the browser until My account keeps it per user (i#99), and the screens without a session, which have no theme control, show the one chosen there. If the browser refuses storage the choice lasts the visit. It is a file and not inline because the CSP (`apps/web/public/_headers`) is `script-src 'self'`; for the same reason the static loader's styles live in `styles.css`.

Main column: max 880 px, padding 24 and 32 at the sides, 64 at the bottom, gap 24 between blocks. Phone: padding 16 12 64, gap 16.

Shell accessibility (lessons from the previous project's UI audit):

- A **"Skip to content"** link is the first focusable element and jumps to `<main id="content" tabindex="-1">`.
- Every page sets a **unique `<title>`**: `{page} · {company} · worKampo` (public pages: `{page} · worKampo`). Each page gives its name with `useDocumentTitle(page)` (`modules/_core/src/app/web/_shared/document-title/`) and the shell adds the company.
- Controls revealed on hover (row actions, copy buttons) also appear on **`:focus-within`**, and are **always visible on touch** devices.
- Sticky table columns and headers have an **opaque background**, so scrolled content never shows through.

## Navigation

- **Settings** opens its first page. Settings pages have a **subnav**: General, Members & roles, Billing. Desktop: a 200 px column left of the content (gap 32). Touch: a horizontal, scrollable row above the content. The sidebar keeps Settings as current on every settings page.
- **Breadcrumb** only on second-level pages (`Settings / Members & roles`, «Áreas / Nueva área»), above the `h1`. Never on top-level pages (Home, Public page). Each crumb is a link; a crumb that leads to no page is never shown (ticket 209).
- **My account** (profile, language, theme, sessions) is reached only from the **user button** at the bottom of the sidebar or the side menu, through a menu: My account, Sign out. It is not in the main nav. Until My account ships, the menu is the [MVP one](#app-shell), and the language is chosen there, in its «Idioma» group.
- **Notifications**: on desktop, a bell icon button at the right of Search with the unread count, named "Notifications, 3 unread" and a «Notificaciones» tooltip; its panel opens to the right of the sidebar, as a popover. In the rail, an icon with a dot. On tablet and phone, the topbar bell with a dot opens a full-height sheet. Tabs Unread / All, "Mark all as read", each item links to the related page. New notifications are not announced live: only the number changes.
- **Unread count and dot**: `--neg` with the number in `--on-neg` (AA), since `--ui` is black or white and does not stand out. Red on a badge means only "unread", never "error"; if the two ever clash, a `--badge` token that points to `--neg` today.
- **Collapsible sections** (when the nav has them): only first-level items have an icon (Home, Search, Notifications and each section), since the rail shows only icons; inner items are text only, indented to the section's text. A section is a button with `aria-expanded` and a chevron at its end; it does not navigate. Several can be open. Each remembers whether it was open in `localStorage`, one entry per section, like the pinned or collapsed sidebar: it lasts across sessions in the same browser and for every company. The section holding the current page always opens, even if it was closed, and goes back to its stored state when the user leaves that page. The side menu of tablet and phone uses the same state (the person, 2026-11-28, ticket 209). A collapsed section holding the current page gets the active mark. The rail shows only first-level icons and unfolds with the sections on hover; on touch, tapping a section's icon unfolds the rail with that section open. Whether a section can also have its own page is decided with the first real section.
- **Command palette** on every app and backoffice screen (see components).
- Every navigation is a real link (`<a href>`): open in new tab and back/forward must work.

## Page head

`h1` of 26 px (24 on touch) on the left with a meta line under it («5 personas · 3 plazas libres en tu plan»); actions on the right (ticket 209).

- **One primary** button with a short verb and an icon («+ Invitar»); the drawer or page it opens carries the full title («Invitar miembros»).
- **Secondary page actions are icon-only** secondary buttons with a tooltip (Copy invite link). Export lives in the [table menu](#lists), not in the head (ticket 209).
- On touch the actions go under the title, at their own width, never stretched.

## Lists

Order on the page: figures → views → toolbar → bulk bar (while selecting) → table or cards → pager (ticket 209). The table, pager, filters, table menu and edit drawer are not built yet: PRD #11 builds them from these rules.

| Part | Rule |
|---|---|
| Figures | The KPIs above the list, titled «Cifras». On desktop the whole title is the button that folds them; the state is remembered per person and they never fold by themselves. They work as a choice (`radiogroup`, none chosen at first; the chosen one filled and bold) that applies its view. A figure of another page is a link («Invitaciones pendientes · Ver invitaciones»). Below 1024 px there are no figure cards (ticket 209, replacing pressed KPI buttons). |
| Views | The predefined views always exist. On touch the views button is always there, the only way to them; its menu splits «Predefinidas» and «Guardadas», with their counts. On desktop the row of views shows only when a saved one exists. Changing filters or search shows the **Edited** pill next to the view; «Guardar vista…» is in the table menu (ticket 209, replacing the ghost Save view button). Choosing a view resets filters and selection. |
| Toolbar | Search (max 320 px), the Filters button and, at its end, the table menu, wrapping. |
| Filters | One button with an icon and a summary of what is active («Filtros: Miembro, Activo»; «Filtros (3)» with more than two) and a × that clears them all. It opens a form (popover on desktop, bottom sheet on touch) with groups of checkboxes and the count of each option. «Ver N miembros» applies it; Esc or a click outside drops what was not applied (ticket 209, replacing the filter chips and the touch «Filters» chip). |
| Table menu | A «…» icon button at the end of the toolbar: «Guardar vista…», «Exportar CSV», «Columnas visibles», «Densidad» and «Restablecer vista» (disabled with no changes). |
| Rendering | Desktop: table. Touch: card list with the same data and actions. |
| Rows | The name is a link and the whole row opens the record's drawer, with hover. On touch the whole card opens the record. |
| Selection | Checkboxes in line; the header one is always «Seleccionar todos», and its tooltip says «Quitar selección» while rows are chosen (no «Quitar selección» in the bulk bar). After choosing the whole page, «Seleccionar los 214» chooses every result. Changing filters or view clears the selection. The [bulk bar](components.md#bulk-bar) shows while any row is chosen; bulk actions run in batches of 50 ([ADR-0078](../adr/0078-api-urls-contracts-and-behaviour.md) 9.2). |
| Pager | [Pager](components.md#pager): numbered pages with a rows selector on desktop, «Página 2 de 5» on touch ([ADR-0078](../adr/0078-api-urls-contracts-and-behaviour.md) 2). |
| No results | Empty state "No members match" with «Quitar filtros», or «Borrar búsqueda y filtros» when a search is active too; distinct from the first-use empty state. |
| URL state | View, search, page, page size and sort live in the URL: `?view=&q=&page=&pageSize=&sort=`. Reload, back and shared links restore the same list. Default values are omitted from the URL. An open drawer is also in the URL so it can be shared. |

## Forms

- **Labels above** the field; help text under the field, linked with `aria-describedby`.
- Group related fields in a card with an `h2`; two columns on wide screens via an auto-fit grid (min 240 px), one column on phone.
- **Validation**: on blur for format errors, on submit for everything. Error under the field (what is wrong and how to fix it), `aria-invalid`. On submit with errors: a negative banner at the top with a **summary** linking to each field, and focus moves to it. A short form on a Card screen has no summary: focus moves to the first field with an error.
- **Submit button** stays enabled and in ink; while saving it is the [busy button](components.md#buttons) with «Guardando…» and prevents double submit (ticket 209).
- **Settings** are grouped cards made for reading: one card per section, rows divided by a line. A row with a chevron is a link that opens a drawer for that group. A standalone control (switch or select) saves at once, with «Activado» / «Desactivado» next to it; one with consequences asks for confirmation first (ticket 209, 2026-11-28, replacing edit-in-place settings with a save bar).
- **Create and edit in a drawer**: most forms, creating and editing, go in a [drawer](#drawers-vs-dialogs). On save it closes and updates the list it came from without losing page, filters or scroll position; the new or changed row is highlighted for a moment and a toast confirms. A long form may be a page with sections instead (ticket 209, 2026-11-28, replacing editing in the page). Card screens (Create company) keep their form with a primary submit.
- **Errors in a drawer**: a field's error stays on the field, with an icon, and its help does not disappear. Unlike a page form, the summary goes at the bottom, next to the buttons, only with several errors or a server failure («No se han podido guardar los cambios. Comprueba la conexión y vuelve a intentarlo.») (ticket 209).

## Drawers vs dialogs

| Use a drawer when | Use a dialog when |
|---|---|
| Viewing or editing **a record** while keeping the list in context (member detail, company detail in the backoffice) | A **short decision** that blocks: confirm, choose, type DELETE |
| Content is long, has tabs (View / Edit) or sections | Content fits one screen with 1–3 fields |
| The user may move between records | The user returns to exactly where they were |
| State belongs in the URL (shareable) | Transient; not in the URL |

Never stack a drawer on a drawer; a dialog may open over a drawer (e.g. remove member). On phone the drawer is full width and the dialog is a bottom sheet. The touch filters sheet is a dialog.

The edit drawer ([component](components.md#drawer); not built yet, PRD #11 builds it; ticket 209):

- «Miembro anterior» and «Miembro siguiente» in its head move between records without closing it.
- Closing it with changes asks «¿Descartar los cambios?» with «Seguir editando» and «Descartar» (danger, red).

## Motion

Everything that opens or closes has an effect, now and in every future screen; nothing moves for a user who asked for reduced motion (the person, 2026-12-07 and 2026-12-12; ticket 310). Every design says what opens or closes and which effect of this rule it takes ([design-ui](../procedures/design-ui.md#produces)).

**What appears over the page** enters once, from where it comes, and does not animate again while it stays open. It leaves at once, with no exit animation, so opening and closing in a row never chains two animations.

| What | Entrance | Duration |
|---|---|---|
| A menu that hangs from its button and opens downwards (the account menu of the screens without a sidebar, the company switcher) | Unfolds downwards: clipped from top to bottom, with opacity | `--motion-unfold` |
| A menu that opens upwards from the foot («Sobre worKampo», the account menu of the sidebar and the side menu), and popovers | Moves 4 px away from its button (a menu above it rises), with opacity and scale from 0.98 | `--motion-fast` |
| Dialog and command palette, from `sm` | Grows: opacity and scale from 0.97 | `--motion-fast` |
| Bottom sheets: the dialog on phone, the touch filters | Rise from the bottom edge | `--motion-slow` |
| Drawers | Slide in from their own side | `--motion-slow` |
| Side menu of tablet and phone | Slides in from the start edge (from the right in RTL) | `--motion-slow` |
| Scrim | Opacity | `--motion-slow` |

The direction follows the side the menu really opens on (`data-side`), so a menu that Radix turns for lack of room enters from where it is. When Radix turns it while it is open (the page scrolls or the window shrinks), the entrance does not play again.

**What opens inside the page** (a section of the side menu, the figures of a table, a branch of a tree) unfolds and folds, pushing what is below, in both directions, about 150 ms. `packages/ui` has none yet; the first one brings its token.

**What does not move**: the content of the page; going from one page to another, where the new page appears at once with no fade or slide, since in a work app instant feels faster and the sidebar and header stay still (the person, 2026-12-12; the backoffice too); toasts; tooltips. The exceptions that already have their rule stay as they are: the [skeleton](components.md#skeleton)'s shimmer, the [app loader](components.md#app-loader)'s bar, the button's spinner and the [rail](#app-shell), which unfolds on hover.

**Reduced motion** (`prefers-reduced-motion: reduce`): nothing moves. Everything appears and goes at once, and neither the skeleton's shimmer nor the loader's bar runs. Components apply their entrance only through `motion-safe:`, and plain `animation` rules sit in `@media (prefers-reduced-motion: no-preference)`. The one exception is the static [app loader](components.md#app-loader)'s 300 ms wait before it shows (`app-loader-wait`): it is a delay, not motion, so it stays, and a fast load shows no flash of the logo.

**Tokens** (`tokens.css`): `--motion-fast` 140 ms, `--motion-unfold` 180 ms, `--motion-slow` 200 ms and the curve `--ease-out` (`cubic-bezier(.2, 0, 0, 1)`), used by every entrance. A component never writes its own time or curve.

## Destructive actions

- Destructive settings live in a **danger zone** at the bottom of the page or drawer: a card with `--neg-border` borders, each row = title, consequence text, **danger outline** button.
- The button label names the action and object and ends in an ellipsis when another step follows ("Remove Marc…").
- The confirmation dialog states **what is lost and what is not** ("Marc loses access immediately… His account and other companies are not affected").
- **Irreversible** or high-impact actions (remove member, delete company) require typing **DELETE**: field labelled "Type DELETE to confirm"; the **danger** button stays disabled until it matches exactly.
- Reversible actions use a toast with Undo instead of a confirmation.
- The last step of anything that cannot be undone is a filled red **danger** button (ticket 209).

## Screen states

Every screen specifies these states (ADR-0093 Specify):

| State | Pattern |
|---|---|
| Ready | Normal content |
| Empty (first use) | Empty state explaining what will appear and the action to create the first item; it looks different from no results. Its icon is one of the context in a soft circle ([component](components.md#empty-state); ticket 209) |
| Empty (no results) | Empty state with «Quitar filtros» ([lists](#lists)) |
| Loading | Skeleton with the shape of the real page, after ~300 ms; no full-page spinners. The only exception is the app loader (components), while there is no layout yet |
| Error | Negative banner (or the error page) saying what failed and what to do, with «Reintentar»; data already loaded stays visible |
| Offline | Amber, distinct from the red error (ticket 209) |
| No access | A lock, an explanation that the user's role cannot see it and who can grant access, and «Volver a Inicio» (ticket 209); never a blank page |
| Long data / unicode | Names truncate with ellipsis and full text in a tooltip or the detail; RTL and long words do not break the layout |

**System pages** (the [card screens](#public-pages-and-auth) layout on `--chrome`, with a link home: the logo in the top bar with nothing at its right, none inside the card, and the legal footer; a status icon by the title; the code as a meta line "Error 404" under the text; component: [SystemPage](components.md#system-page)): 404 Page not found, 403 No access, 500 Something went wrong, Maintenance (with expected end time when known). The 500 page shows the error reference id.

**Error reference**: 500 pages and unexpected-error banners show a short reference id ("Reference: 7F3K-92QD") with a copy button. The same id is in the server logs and Sentry so support can find the event; it contains no personal data.

The worKampo logo is only for entry and system screens (card screens, system pages, the app loader); empty states inside the app use the context icon (ticket 209, 2026-11-28, replacing the logo mark in empty states).

## Feedback and status colour

Rules for the [toast](components.md#inverted-surfaces-toast-tooltip-save-bar) and the [badges](components.md#badges-and-small-marks) (ticket 209):

- Success toast with a green check; error toast with a red icon.
- **What is working is blue** (ticket 313, the person, 2026-12-07): every spinner and the app loader's bar are `--info`, which reaches 7:1 on white and on the page grey (in dark its own value). Today the spinners are the busy `Button`, the busy option of `Segmented` and the busy row of `Menu`. The exception is the spinner inside a primary or danger button (ink and red fills), which keeps the text colour because blue does not show there; the busy option's text does not change colour. The skeleton stays grey: it is the place of content that is coming, not something working. This is not the blue of the old new-version banner, which said nothing; here it says «en marcha». The seat meter's colour rule comes with its feature (PRD #13).
- A bulk action that fails in part shows in amber, and what failed stays selected.
- Statuses with colour: «Pendiente» blue, «Caduca pronto» amber, «Caducada» red. «Sin plazas libres» is an amber icon with «Ampliar plan». «Suspendido», roles and navigation have no colour.
- System pages say with colour what happened (ticket 280): a 40 px icon in a tinted circle at the left of the title, red for the 500, blue for the 404, amber for the 403 and maintenance. The icon is decorative, the title says it; the actions stay in ink.

## New version available (D59)

Every API answer says which version of the SPA is deployed (`X-App-Version`, a hash of the SPA's files) and, in an emergency, the oldest build still allowed (`X-Min-Client-Version`, the ISO date of that build). The client compares them with its own build; it never uses either value as a destination.

- **E1 reload on the next navigation.** When a newer version of the SPA is deployed, the next navigation to another screen reloads the page at its destination, which is always a path of the app. The user sees no message, only the first-load app loader if it takes more than 300 ms. At most one reload per new version, and only on a navigation: never from a timer or an answer.
- **E2 nothing changed for the SPA.** A deploy that does not touch the SPA's files keeps the same version, so navigating does not reload.
- **E3 never over unsaved changes.** While the save bar is visible there is no reload and no notice; the first navigation after the user saves or discards reloads.
- **E4 a failed code load.** When a screen's code fails to load, the page reloads once, without a message. If it fails again, the 500 page of [components.md](components.md#system-page) shows, without a reference line: the failure is the browser's and the server has no event for it.
- **E5 notice after 30 minutes.** 30 minutes after a new version is detected without navigating, an ink [toast](components.md#inverted-surfaces-toast-tooltip-save-bar) shows the reload icon, «Hay una versión nueva» and the text button «Recargar» (`Toast tone="info"`; in the dark theme the toast is light, like the others). It replaced the blue floating banner, whose blue said nothing (ticket 313). Once at the root route, after the screen: at the bottom centre, 24 px from the edge, max width 440, over the shell and every card screen, never on the system pages. It cannot be closed: closing it would keep the old version, and the next navigation reloads anyway. It stays until the page reloads (its button or the next navigation) and hides while the save bar is visible. Its `role="status"` container is always in the DOM; it never takes the focus and is the last stop in the tab order.
- **E6 minimum version.** When an answer brings a minimum later than the date of the user's build, a blocking `AlertDialog` shows «Recarga para continuar», «Hay una versión nueva de worKampo y esta ya no se puede usar.» and one primary button «Recargar», busy (`aria-busy`) until the page unloads. Only that button closes it: Esc, the scrim and a click outside do nothing, and it has no close button. It shows on every screen except the system pages, also while the save bar is visible, and it wins over the E5 notice. On a phone it is a bottom sheet with a full-width 44 px button.
- **E7 the build travels with every call.** Every API call carries the build's version in `X-Client-Version`.

## Long-running work (D56)

When an action starts work that takes more than a few seconds (export, import, delete a company):

- The action returns at once: a toast "We're processing it. We'll let you know when it's ready." and the action shows its state (badge `info` "Processing" with progress when known) where it was started.
- The user can leave the page; nothing is lost.
- On finish: an in-app notification that links to the result (and an email if it took long). On failure: a negative banner on the same place with what failed, the error reference and Retry.
- Starting the same action twice while it runs is not possible: the control shows "Processing" and is disabled.
- The client polls the job status with increasing intervals and stops when the page is hidden.

## Staff session (D50)

When staff enters a company ("Enter as"):

- An **amber banner** (`banner-staff strip`, `role="status"`) across the top of the main column on **every page**, never dismissible: "Viewing as staff", staff name, **countdown** ("47:12 left"), the reason, **Enable editing…** and **Exit session**.
- Read-only by default: write controls keep their place but are `aria-disabled` with the tooltip "Read-only session".
- **Enable editing…** opens a dialog that asks for its own reason; while editing is enabled the banner says so.
- The workspace button shows "Viewing as staff" instead of the role.
- The backoffice shows the active session too. Amber is used for nothing else in the app except warnings.

## Accessibility

On top of WCAG 2.2 AA ([README](README.md#principles)) and the [shell's rules](#app-shell) (ticket 209):

- Logical properties (`margin-inline-start`, `inset-inline-end`), so right-to-left works; directional arrows (pager, chevrons, back) flip in RTL.
- Real markup: `h1` and `h2`, buttons that act and links that go, `th scope`, switches with `role="switch"`, dialogs and drawers named and described, close buttons named «Cerrar».
- On touch: 44 px targets and 16 px field text; list checkboxes have a 44 px touch area.

## Responsive

| Device | Width | Behaviour |
|---|---|---|
| Desktop | ≥ 1024 | Sidebar (or rail), tables, centred dialogs, right drawers, 36 px controls |
| Tablet | 834 (design width) | **Same as phone**: topbar + side menu, no sidebar or rail, card lists, Filters sheet, 44 px controls; the drawer is 480 px over the touch layout (ticket 209) |
| Phone | 420 (design width) | Same as tablet plus: bottom-sheet dialogs, full-width drawers, tighter page padding, hidden secondary header links |

In Tailwind, `lg:` (1024) is the single layout breakpoint; below it the touch layout applies. Content still adapts fluidly inside each range (`grid-cols` auto-fit, wrapping toolbars). Public pages (Astro) follow the same breakpoints.

## Dark mode

- All colours come from tokens; components never hardcode colours. `.dark` on `<html>` switches the token set.
- **User preference** in My account: Light / Dark / **System** (default). System follows `prefers-color-scheme` and reacts to changes live. The choice is stored per user and applied before first paint to avoid a flash.
- The app and the backoffice follow the preference above. **Marketing pages and each company's public page are light only**: they do not follow `prefers-color-scheme` (ADR-0070). Forced colours still work.
- Check both themes in Verify (ADR-0093).

## Commercial emphasis (ADR-0070)

Colour in the app means data, status or a business moment. A business moment uses `--commercial` (the logo's sky), never green or orange: they read as "OK" and "warning".

- **Where**: the end of a trial ("Trial · N days left"), "Upgrade", the recommended plan, a "New" badge for a feature.
- **At most one per screen.** If two compete, the one closer to the user's task wins and the other stays ink.
- **Shape**: a fill (`--commercial` with `--on-commercial` ink text), a band (`--commercial-bg`) or a 2 px ring (`--commercial-border`). Never a small badge alone: that shape is `--info`.
- Text in the colour only with `--commercial-text`, and only where a fill or ring is not possible.
- Primary buttons, links, focus and selection stay ink. A primary "Upgrade" button is ink; the band or ring around it carries the emphasis.

## Marketing pages (ADR-0070)

The worKampo landing, pricing, the marketing site and help or changelog pages that sell. Sign in, create company and a company's public page are not marketing pages.

- Free use of the logo palette (`--brand-sky`, `--brand-green`, `--brand-orange` and their tints), illustration and graphic resources, without overdoing it: **one accent per section**, and the primary button stays ink.
- Text on a fill: ink on sky (7.43:1) and orange (6.63:1), white on green (4.57:1; ink on green is 4.13:1, below AA). Sky and orange are never text on a light background; green only on white.
- **Light only**, WCAG 2.2 AA, and light pages: static HTML (Astro), no image or video that slows the first load.

## Public pages and auth

- Landing and marketing (Astro): `--bg` white, header with logo, nav, Sign in / Get started; on phone the nav collapses into a menu button.
- **Card screens** (sign in and its code, choose and create a company, accept an invitation, return from checkout; ticket 280, round 6, the person, 2026-12-06): on `--chrome` at every size, with no sidebar, a top bar, the card centred and a legal footer. The bar has the worKampo logo at the left and, at the right, the language selector (a segmented control, ticket 304) without a session, the account button with one, and nothing on the system pages (at the root the app does not know whether there is a session). The card is centred in the space between bar and footer; when it does not fit, it starts at the top and the whole page scrolls down to the footer (`justify-content: safe center`); on phone, when a field takes the focus the browser brings it into view. This replaces the single column with the slot under the card (round 5), the card at the top on phone (the person, 2026-11-22) and "full screen on phone" of D7.
  - The card holds only its task; on phone it keeps its border and radius, 16 px from the screen edges.
  - **The account** (with a session): the account button (avatar, name, email and a chevron; on phone only the avatar, see [Card screen](components.md#card-screen)) opens the [user menu](#app-shell) downwards, the same as in the sidebar: header with the name and email, language, theme and «Cerrar sesión»; «Mi cuenta» joins when it exists (#99). While the account loads, its place in the bar stays empty with its size, so the bar does not move.
  - **The legal footer**: without a session (sign in, code, invitation) «© {year} worKampo · Al continuar, aceptas los Términos y la Política de privacidad.»; with a session and on the system pages «© {year} worKampo · Términos · Privacidad». The year comes from the current date. «Términos» and «Política de privacidad» link to the legal pages; while those do not exist they are plain text, like «Legal» in «Sobre worKampo» (#266). On phone it may wrap to two lines.
  - **Language selector** (`/login` and `/login/code`, tickets 94 and 304): the [segmented control](components.md#choice-controls) EN · ES · CA at the right of the top bar, the same control as the [«Idioma» group](#app-shell) of the user menu: a radio group named «Idioma» for assistive technology only, with no visible label, each option named in its own language with its `lang` (English, Español, Català) and a tooltip equal to that name, in the order of `LANGUAGES`; the active one is checked, also when it comes from the browser. It comes before the card in the tab order: Tab enters the checked option and the arrows move and choose; the initial focus stays on the first field. On choosing, the option is busy (spinner, `aria-busy`) and the checked one stays the previous one while the texts load and the page stays in the old language, with no loader; then the whole screen switches at once without a reload, `<title>` included, the new option is checked, the typed email or code stays, the focus stays on the option, and the choice is saved in the technical cookie `__Host-lang` ([ADR-0047](../adr/0047-i18n-from-the-start.md#updates)). Of several quick changes with the arrows, only the last counts. If the texts fail to load, the previous option stays checked, no cookie is written and the error [toast](components.md#inverted-surfaces-toast-tooltip-save-bar) «No se pudo cambiar el idioma» shows with «Reintentar» (it asks for the same language again), the same text as the user menu; there is no banner in the card. If the cookie cannot be written, the change lasts for the visit, without a notice. On phone it keeps the component's touch height; at 200 % zoom the bar moves it to the next line. System pages have no selector.
  - **Up to 5 languages** (ticket 304): the interface language is a segmented control while there are up to 5 languages; past that it becomes a `Select`, here and in the user menu at once. The company's language in the create-company form is data, not the interface language, and stays a `Select`.
- **No third-party scripts** (analytics, chat) on `/login` (ADR-0093); the font is self-hosted.
