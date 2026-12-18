# Patterns

How components combine into screens. Component details are in [components.md](components.md); copy rules in [content.md](content.md).

## App shell

`AppShell` ([components](components.md#app-shell)) is the layout of `/c/$slug`: every company page renders inside it, "Page not found" too, with no item current. The shell lays out the same on every device: the page shows only what it needs, and everything else is in the sidebar, with the user at its bottom (ticket 196). The menu described here is the one of ticket 446 (the person, 2026-12-12 to 2026-12-14; mockup `prototype` @ 0f7ef85, `screens/app/_AppShell.dc.html`).

| | Sidebar (desktop) | Rail (desktop, collapsed) | Tablet and phone (< 1024) |
|---|---|---|---|
| Company | The header of the sidebar: the company alone, at full width, with the header button at its end | Avatar at the top of the rail, which opens the company switcher beside the rail; on hover the rail unfolds with the name and «Fijar menú lateral» | In the topbar, and in the side menu's header with «Cerrar menú» |
| Top row | Inicio at the start; Notifications, ⓘ «Sobre worKampo» and Search at the end | The same icons in a column | The same row, at 44 px, without «Ctrl K» |
| Sections | The list under the top row, the only part that scrolls | Each section is its icon, a link to its first option | The same list, without peek |
| User | At the bottom, with the account menu | 44 px avatar at the bottom; its account menu unfolds the rail and opens upwards | At the bottom of the side menu, the account menu upwards |
| Topbar | None | None | Menu button and company; the bell when it exists |

**The shell shows only what exists.** An item whose PRD has not shipped is not rendered, not hidden by CSS. Today: the company, the top row with Inicio and ⓘ, an empty list and the user. The shell has places for Search, Notifications and the Empresa section, but they render only when their feature exists.

**Desktop (≥ 1024)**: a sidebar of 256 px or a rail of 64; no topbar, so the page starts 24 px from the top. Top to bottom (company app):

1. **Header**: the company alone (logo, the [Avatar](components.md#avatars) initials palette, and the name), without the role under it, and «⌄» after the name; it is the button of the **company switcher** (below), no longer a link to `/companies`. The name takes the whole width and is cut before only while the header button shows. A tooltip over the name gives the name and the role: «Northwind Logistics · Propietario». At its end, the **header button** (below).
2. **Top row**: Inicio at the start, with its text; on its own page a marked pill (`--nav-active`, `aria-current="page"`). At the end, in this order: Notifications (Post-MVP), ⓘ «Sobre worKampo» and Search (tooltip «Buscar · Ctrl K», ticket 101). Inicio is not in the list. Each tool comes with its feature: today the row holds Inicio and ⓘ.
3. **The list** (`<nav aria-label>` wraps the top row and the list, so the landmark is never empty): the sections, in the order their area is used. Empty today: Inicio is in the top row and Empresa comes with its first page.
4. **Foot**: the **user button** (avatar, name, email), with «Recientes» above it (ticket 448). No fixed main action of a module: «Prefiero en sidebar no poner el boton ese de accion principal del modulo» (the person, 2026-12-12).

**Backoffice**: the same shell, the same top row, ⓘ, the header button and Ctrl + \; its blocks (Clientes, worKampo) are sections of the list. Only the header changes: the logo with «BO» and the staff member's role, because each role sees a different backoffice. That header is a piece of its own, mounted by ticket 335 without touching the menu; its memory uses `bo` as area.

- **Empresa** (the person, 2026-12-12): the company's administration, grouped in one section so the first level stays for daily work. Its options, in the order a company is set up: Ajustes, Estructura, Equipo, Roles, Historial and, after the MVP, Página pública. Each page's ticket adds its entry in its place, with the rule of who can open it. Empresa shows only if the person can open one of its pages; today, owner and administrators (also of a branch). Until its first page exists it shows for nobody. Hiding a page is not access control: the server decides every page and its API.
- **Sections**: a section is a button with `aria-expanded` and a chevron at its end; it does not navigate. Under it, its options, text only, indented to the section's text; only first-level entries have an icon (Inicio, the tools and each section), since the rail shows only icons. A section with no option the person can open does not show. Several can be open.
  - **The current page**: opening a page opens its section. If the person closes that section with a click, the section carries the current page's mark, since its option is not seen; when it opens or peeks, the mark goes back to the option (the person, 2026-12-13).
  - **Peek** (mouse only): with the mouse still for about 300 ms over a closed section, it unfolds; it folds about 250 ms after the mouse leaves the section and its options. A click leaves it open. On touch and with the keyboard nothing peeks. While the keyboard focus is on one of its options, a peek does not fold; it folds about 250 ms after that focus leaves, if the mouse is out by then (ticket 446 review: folding would make the focused option inert). A peek ends when the sidebar folds to the rail.
  - **Remembered**: the sections the person opens or closes with a click stay so when the page changes and after a reload, also when the person goes to a page inside a section they closed (it stays closed and carries the current page's mark). A peek is not remembered.
  - **On the rail**: the section is its icon, a link to the first option the person can open. When the rail unfolds or folds with the focus on the section, the focus goes to its counterpart: the rail link to the section's button, and back.
  - **Effect**: the options unfold and fold pushing what is below, with `--motion-section` ([motion](#motion)).
- **Recientes** (ticket 448; the person, 2026-12-12: «las acciones últimas o más frecuentes del user actual», never a fixed main action of a module; mockup `prototype` @ 064649c): in the foot, above the user, the last three pages the person opened, to go back to them with one click. Since ticket 529 (the person, 2026-12-17: «Usar la forma de la app»; mockup `prototype` @ 9629a13) it is a section of the menu like «Empresa»: a row with a clock icon, «Recientes» and the arrow, and the pages indented below without icon; open at first, the browser remembers if the person closes it (the state of the sections), with their effect; hidden on the narrow icon menu. The side menu closes when a page is chosen. It shows no «Más frecuentes»: only the last three.
  - **What counts as a page**: only pages of the menu, never a record or a drawer: opening an animal or a member counts as its list, even when the state is in the URL. Inicio and the page you are on are left out. A page counts once whatever the screen size it was seen on.
  - **Its name**: the one the menu gives it, except when it needs its section to be told apart; then the page's title («Ajustes de Empresa» and «Ajustes de Ganado», where the menu says «Ajustes» in both).
  - **Only what the person can open now**: a page they lose the permission for leaves the list, and comes back if they get it back. Hiding is not access control.
  - **Hidden** with nothing yet, and on the rail. The foot is never the part that scrolls: when the menu does not fit, the list scrolls.
  - **Kept** in the browser, as the rest of the menu: `workampo:menu:recent:<area>:<company slug>:<person id>`, by page id (not text, so it follows the language), eight at most, forgotten at sign-out. The backoffice has its own, with area `bo`. Moving it to the account (the database) waits until someone asks: it would write to D1 on every page opened.
- **Header button**: one button at the end of the header that changes with the state and says its shortcut (`aria-keyshortcuts="Control+\"`), with its name and the shortcut as tooltip, such as «Soltar menú lateral · Ctrl \»:
  - pinned sidebar: the crossed pin «Soltar menú lateral», shown only with the mouse over the sidebar or the keyboard focus inside it, always on touch; it collapses the sidebar to the rail;
  - collapsed and floating (hover, focus): the pin «Fijar menú lateral», which pins it again;
  - collapsed without a mouse (touch on desktop): the panel icon «Desplegar menú lateral» under the company avatar, as before; Ctrl + \ pins it from there too.
  - On macOS the shortcut is written «⌘ \», like `Ctrl K` and `⌘K` of the palette.
- **Ctrl + \** (⌘ + \ on macOS) collapses and pins the sidebar from anywhere at ≥ 1024. On a Spanish keyboard the physical key is the ç (`code` `Backslash`); never with Alt or AltGr, which types the backslash. It does nothing while the side menu or a modal dialog is open. Holding the keys toggles once: the key's repeats are ignored.
- **What the browser remembers**: whether the sidebar is collapsed and the sections opened or closed with a click, in `localStorage` under `workampo:menu:<area>:<company slug>:<person id>` (area `app` or `bo`). It is read synchronously, so the sidebar appears already collapsed, with no flash. Every access is in `try`; a missing or unreadable value, or a browser that does not let it be stored, leaves the defaults: pinned, and only the current page's section open. Only booleans of known keys are read; the rest is ignored. Signing out removes every key of the menu. The old key `workampo:sidebar` is no longer used and is removed at sign-out.
- **Scroll**: the header, the top row and the foot stay; only the list scrolls. Its bar is thin and shows with the mouse or the focus inside the list, always on touch. The current page's mark moves with its option.
- **Sidebar edge**: the pinned sidebar and the rail share the page's background, with no border; a soft shadow (`--shadow-sidebar`) separates them. The floating rail and the side menu keep their stronger `--shadow-drawer-start`, so the shadow tells how far above the page the menu sits (ticket 215).
- **Active item**: no background. The label in weight 600, label and icon in `--text`, `aria-current="page"`, and an ink mark of 3 × 16 px flush with the sidebar's edge; hover shows the same mark, softer. The same in inner items, the rail (icons only: the current one in `--text`, the rest grey), the floating rail and the side menu, whose end edge carries the mark. It never relies on colour alone (ticket 215, replacing the tint of ticket 196). Inicio, in the top row, is the exception: a pill in `--nav-active`.
- **Rail**: icons only. Labels are visually hidden, not removed, so each item keeps its accessible name; no tooltips. An icon navigates with one click, without waiting for the rail to unfold.
- **The rail unfolds on hover**: after about 300 ms with the mouse over it, it unfolds to 256 px floating over the page, with `--shadow-drawer-start`; the page does not move. It folds 300 ms after the mouse leaves. With reduced motion it appears without animation, as the [motion rule](#motion) asks; its own timing is an exception the rule keeps.
- **Keyboard on the rail**: the rail unfolds when the focus enters it with Tab, and folds when the focus leaves or with Esc. After Esc it stays folded until the focus leaves the rail. Only keyboard focus holds it open: a click leaves the focus inside, yet the rail folds when the mouse leaves.
- **Held open by its menus**: while the account menu, the ⓘ menu or the notifications panel is open the rail does not fold; it folds when they close. With a menu open, the first Esc closes only the menu.
- **Touch screens on desktop** (`hover: none`, such as a landscape iPad): «Desplegar menú lateral» stays visible under the company avatar. It opens the floating rail with «Fijar» inside, like hover; a tap outside, Esc or choosing an item folds it, as in the side menu. «Fijar» and opening or closing a section do not. With a mouse, choosing an item leaves the rail as it is.
- **Tablet and phone (< 1024)**: no sidebar, no rail and no collapsed state. **Topbar** 56 px, sticky, on `--chrome`: menu button, company logo + name, the notifications bell when it exists; no avatar. The menu button opens the **side menu**.
- **Side menu**: 280 px from the start edge, `--shadow-drawer-start`, over the scrim; it slides in from that edge and the scrim fades in ([motion](#motion)); a modal dialog with the content of the expanded sidebar: at the top the company alone and «Cerrar menú» (✕); the top row with 44 px buttons and no «Ctrl K», the ⓘ menu opening under it; the sections, without peek; the user at the bottom, whose account menu opens upwards. On open the focus goes to the company button and stays trapped inside; on close it returns to "Open menu". It closes with ✕, the scrim, Esc, choosing an item, when the window reaches 1024 px, or by swiping the panel towards its edge more than 60 px (towards the right in RTL). Controls are 44 px.
- **Short windows**: see Scroll; the header, the top row and the user stay fixed.
- **Safe areas**: `apps/web/index.html` sets `viewport-fit=cover`, so `env(safe-area-inset-*)` has a value. The topbar adds the top inset and both sides, the page both sides, and the side menu the top, the start side and the bottom one under the user.
- **Tab order on desktop**: "Skip to content", the company, the header button, Inicio, the tools (Notifications, ⓘ, Search), the list, the user and the page.
- **Background**: flat `--chrome` in light and dark, the main column too, so the whole page is grey in light and warm dark grey in dark. Cards, tables, panels and popovers sit on `--surface`.
- **Areas**: the area tree selector (ticket 73, [ADR-0072](../adr/0072-organization-units-and-scoped-roles.md)) is not in the shell. It goes in the head of each page scoped to a unit; company pages do not show it. The sidebar stays the company's.
- **Long names**: one line with an ellipsis and `dir="auto"`; the accessible name is always the full one. The company's name has its tooltip (name and role) always, except in the side menu, where a tooltip's layer would take the Esc that closes the panel; the user's, only when the text is cut, on hover and on focus. Sections and options the same, with the full accessible name.
- **Company switcher** (ticket 447; the person, 2026-12-12 and 2026-12-13): inside a company, the person changes company from the menu, without going out to «Elige una empresa». The company of the header is a menu button (`aria-haspopup="menu"`, `aria-expanded`) with «⌄» always visible after the name; on the rail the avatar opens it, without «⌄».
  - Sidebar: the menu hangs under the header, 264 px wide, over the menu and the page, and unfolds downwards ([motion](#motion)). Rail: the same menu opens beside the rail (at its right; at its left in RTL), aligned to the top. Side menu (< 1024): the same rows unfold under the company inside the panel, pushing what is below, not in a layer over it; tapping the company again folds them, and its «⌄» turns while open. Choosing another company navigates and closes the panel. The topbar does not change.
  - One row per company, at least 44 px: avatar, the name on one line and under it the person's role there in `--text-2`; the current one with ✓ in `--ui` and `aria-checked`. Same order as «Elige una empresa», alphabetical by the language. The role is the person's on the company's root unit, as in the company's context (the Security section of ticket 447); a role that does not arrive (a company half created, or a role only on an area below the company) leaves the row with the name alone. Only companies where the membership is active, as in «Elige una empresa».
  - Each row is a link to `/c/<slug>` (or the company's address on another origin): a click opens its Inicio, not the same page, since the permissions there may differ; Ctrl + click, middle click or «Abrir en otra pestaña» open it in another tab. Choosing the current one closes the menu and does not navigate; with Ctrl or the middle button it opens in another tab, as any row.
  - Only companies: no «Crear empresa» nor any other action (see [creating a company](#navigation)). With one company it opens the same, with its row and ✓.
  - From 8 companies, a search box at the top, with the focus on open (in the side menu too): «Buscar empresa», by name, ignoring case and accents; with no match, «Ninguna empresa coincide» and nothing else, announced as a status while the focus stays in the box. While a search is written the box stays, even if the list drops under 8.
  - Keyboard: Enter or Space on the company open it with the focus on the current company (with a search box, in it); ↑ ↓, Home and End move; Enter chooses; Esc closes and returns the focus to the company; Tab closes. With the search box, the arrows go from it to the rows and the letters type in it, they do not jump to a row. In the side menu the same with an external keyboard, the rows unfolded instead of a menu: Escape folds them back onto the company and leaves the panel open.
  - States: the list is asked for when the menu opens if it is not cached (the login's stays), with three skeleton rows meanwhile; if it fails, «No se han podido cargar tus empresas» with «Reintentar», and the menu keeps working; when «Reintentar» brings the list, the focus goes to the search box or the current company. A list that arrives without the current company is shown as it comes, without ✓. Many companies scroll inside the menu, at most the window's height minus a margin; in the side menu they scroll inside the panel, at most half the window's height, so the rest of the menu stays below.
  - The backoffice has no switcher: it has no companies of its own, and its header does not change.
- **The role** leaves the sidebar (the person, 2026-12-12) and shows where it helps: in the company switcher, in «Elige una empresa» («Administrador · /c/clinica-norte»), in the user menu, in the tooltip of the company's name and in the greeting of Inicio.
- **User menu (MVP)** (tickets 94 and 279): only what is personal. A non-interactive header with the avatar, the name and the email (the email alone when there is no name) and, inside a company, a third line in `--text-2` with the role there, «Propietario en Northwind Logistics» (ticket 447), a separator, «Mi cuenta» disabled with the tag «Próximamente» (until i#99), a separator, the «Idioma» and «Tema» rows, a separator and «Cerrar sesión», which goes to `/login`. On the [card screens](#public-pages-and-auth) with a session (ticket 280) the same menu opens downwards from the avatar at the right of the top bar, without «Mi cuenta» and its separator, since there is no company. Each row has its icon and visible label at the left and a segmented control at the right. Every notice of the menu goes to the [toast](components.md#inverted-surfaces-toast-tooltip-save-bar), never inline in the menu, and the menu stays open: while signing out the item is busy, and a failure shows the error toast and the item can be chosen again. Keyboard and sizes: [Popover and menu](components.md#popover-and-menu).
- **«Sobre worKampo»** (ticket 266): the entry for what is of the platform, not of the account or the company. The ⓘ icon button (`AboutButton`) of the top row, with the tooltip «Sobre worKampo» (ticket 446; it left the foot); in the rail an icon in the column of the top row; in the side menu the same button at 44 px, without its tooltip, whose layer would take the Esc that closes the panel (as the company's). The user menu keeps only options of the personal account; the company's things go in the nav; this menu holds what is the app's. The name is `APP_NAME` as plain text («Sobre worKampo», no bold or other detail on the product name). The row is not a page, so it is never marked current.
  - **Content, in this order**: help actions («Ayuda» with the «?» of the page's help, «Novedades» with a megaphone, «Informar de un problema»), a separator, the «Legal» group («Privacidad», «Términos»), a separator and, always last, the web version: «Versión del 4 dic 2026 · 3fa9c1e07b2d» (the date in the language of the app, the hash whole). New items go above the version. About eight rows at most; past that a group links to an index page.
  - **Version**: selecting it copies the hash, the menu closes with the focus back on the row, and a [toast](components.md#inverted-surfaces-toast-tooltip-save-bar) says «Versión copiada» outside the menu. Without a clipboard an error toast says so and the version text can still be selected. A build with no date (the dev server) shows no version line.
  - **Links** go to the public site, which has its own pages (`/docs`, `/docs/changelog`, `/legal/*`, with the language in the path); they open in another tab. Only «Novedades» exists today; the others are disabled with the tag «Próximamente» until their page exists.
  - **Menu**: opens downwards from its button ([motion](#motion), `--motion-unfold`), in the sidebar, the rail and the side menu; it closes at once.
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
- **Own URL for child pages** (the person, 2026-12-17: «las paginas hijas deben tener url propia que se pueda compartir»; ticket 537): every child page (second level) has its own URL that can be shared. Opening the link shows that page and what is seen in it (period, view, filters), and the title carries «Copiar enlace» as on any page. A personal preference (for example a collapsed panel) is not in the link. Going back through the breadcrumb, the URL of the page above does not carry those parameters.
- **My account** (profile, language, theme, sessions) is reached only from the **user button** at the bottom of the sidebar or the side menu, through a menu: My account, Sign out. It is not in the main nav. Until My account ships, the menu is the [MVP one](#app-shell), and the language is chosen there, in its «Idioma» group.
- **Notifications**: on desktop, a bell icon button at the right of Search with the unread count, named "Notifications, 3 unread" and a «Notificaciones» tooltip; its panel opens to the right of the sidebar, as a popover. In the rail, an icon with a dot. On tablet and phone, the topbar bell with a dot opens a full-height sheet. Tabs Unread / All, "Mark all as read", each item links to the related page. New notifications are not announced live: only the number changes.
- **Unread count and dot**: `--neg` with the number in `--on-neg` (AA), since `--ui` is black or white and does not stand out. Red on a badge means only "unread", never "error"; if the two ever clash, a `--badge` token that points to `--neg` today.
- **Sections of the menu** (Empresa and the ones to come): how they open, peek, are remembered and show on the rail and the side menu is in the [app shell](#app-shell) (ticket 446, replacing the rule of ticket 209). Whether a section can also have its own page is decided with the first real section.
- **Command palette** on every app and backoffice screen (see components).
- **Creating a company: at the start and in My account, never in daily navigation** (the person, 2026-12-13; ticket 447). Creating a company happens once, and having it one click from daily use invites companies that will not be used (and give support review work). So the company switcher does not offer it; «Elige una empresa» is for choosing and carries only a quiet link centred at its foot, «Crear otra empresa», to `/companies/new`; the entry with no company goes straight to creating one, and «Empresa pendiente de revisión» corrects a request; whoever accepts an invitation sees the option in no step; My account › Empresas links to it (ticket 325).
- Every navigation is a real link (`<a href>`): open in new tab and back/forward must work.

## Page head

`h1` of 26 px (24 on touch) on the left with a meta line under it («5 personas · 3 plazas libres en tu plan»); actions on the right (ticket 209).

- **One primary** button with a short verb and an icon («+ Invitar»); the drawer or page it opens carries the full title («Invitar miembros»).
- **Secondary page actions are icon-only** secondary buttons with a tooltip. Export lives in the [table menu](#lists), not in the head (ticket 209). The page's link is not one of them: it goes by the title (below). There is no general invitation link either: each invitation's link is copied only from its drawer (the person, 2026-12-09; ticket 359).
- **Link and help by the title** (the person, 2026-12-09; ticket 359): every page of the app and the backoffice carries, after its title, the help «?» (always visible) and the link icon (on hover or focus; always on touch), which copies the URL as it is, so a list is shared with its view, filters, search and sort. Not beside the head's buttons, where it read as part of them. A drawer carries the same by its title (ticket 369). The sign-in screens and the system pages (403, not found, maintenance) carry neither: they are not places to share. A dialog never carries them.
- **Help links come from the route** (the person, 2026-12-09; ticket 359): the help URL is the page's own with the `/docs` prefix and without what changes from one person to another: `/c/acme/team` → `/docs/team`, the company home → `/docs/home`; a drawer adds its parameter's name, not its value (`?member=123` → `/docs/team/member`); a tab adds its name (`?tab=general` → `/docs/settings/general`); a section is a `#hash`. No language in it. The backoffice's keys take the `bo/` prefix, and in the MVP they all land on `/docs/bo`. Nobody writes them: the app computes them, and a page may only declare another key or section (`help: 'team#roles'`), `help: false` or `link: false`, and its tabs. The help resolves a key with no article by going up (`team/member` → `team` → its home). One global switch shows the «?» once the help is published (PRD #15); until then the links are already the final ones. `pnpm help:report` lists the keys with no article; an article with no key fails `pnpm check`.
- **Tabs live in the URL** (ticket 359): `tab=<name>`, left out for the default tab, so a page's link opens the same tab.
- **Under the title, only live data** (the person, 2026-12-12; ticket 349: «nunca subtítulo», «no gastar tanta pantalla en textos que solo leerán el primer día»): the line under the `h1` never explains the page. The title already says what it is (it is the menu link's name) and what is read on the first day goes in the help «?» by the title. The line carries only data that changes: the summary of figures with its arrow (desktop), a count (touch, where there are no figure cards) or the state of something («Estás en Pro, con facturación mensual», the URL of the public page, the system status). With no data the title goes alone. What depends on your role or scope goes in a notice, not in the title's line («Ves a las personas de Sede Norte…», «Solo puedes consultar la estructura»): it changes with who you are and removing it would confuse. Card screens (sign in, accept an invitation) are not work pages: their instruction sentence stays. The same in the backoffice.
- On touch the actions go under the title, at their own width, never stretched.

## Lists

Order on the page: figures → views → toolbar → bulk bar (while selecting) → table or cards → pager (ticket 209). The table, pager, filters, table menu and edit drawer are not built yet: PRD #11 builds them from these rules.

| Part | Rule |
|---|---|
| Figures | The KPIs above the list, titled «Cifras». On desktop the whole title is the button that folds them; the state is remembered per person and they never fold by themselves. They work as a choice (`radiogroup`, none chosen at first; the chosen one filled and bold) that applies its view. A figure about a state carries the state's [badge](#feedback-and-status-colour) above the number, and the number stays in the text colour (`--text`, black in light and near-white in dark); the totals («Todas», «Miembros») have no badge (ticket 349). A figure of another page is a link («Invitaciones pendientes · Ver invitaciones»). Below 1024 px there are no figure cards (ticket 209, replacing pressed KPI buttons). |
| Views | The predefined views always exist. On touch the views button is always there, the only way to them; its menu splits «Predefinidas» and «Guardadas», with their counts. On desktop the row of views shows only when a saved one exists. Changing filters or search shows the **Edited** pill next to the view; «Guardar vista…» is in the table menu (ticket 209, replacing the ghost Save view button). Choosing a view resets filters and selection. |
| Toolbar | Search (max 320 px), the Filters button and, at its end, the table menu, wrapping. |
| Filters | One button with an icon and a summary of what is active («Filtros: Miembro, Activo»; «Filtros (3)» with more than two) and a × that clears them all. It opens a form (popover on desktop, bottom sheet on touch) with groups of checkboxes and the count of each option. A state option carries its badge; an option that is a company or a person carries its avatar when the group has a search (more than 6 options); never the badge and the avatar together. The «Filtros: …» button stays text (ticket 349). «Ver N miembros» applies it; Esc or a click outside drops what was not applied (ticket 209, replacing the filter chips and the touch «Filters» chip). |
| Table menu | A «…» icon button at the end of the toolbar: «Guardar vista…», «Exportar CSV», «Columnas visibles», «Densidad» and «Restablecer vista» (disabled with no changes). |
| Rendering | Desktop: table. Touch: card list with the same data and actions. |
| Sort | No table is ever unsorted (the person, 2026-12-12; ticket 349: «nunca sin orden, así desde el primer pedido al back ya está definido»). (1) Each table defines its default order, column and direction, in its living spec, not only in code. (2) It shows from the first load: the arrow on that header and `aria-sort`; on touch «Ordenar por» marks it and the «Dirección» group is never disabled; there is no «Sin orden» option. (3) Screen and server take it from the same place ([defaults](#lists-defaults)); the default order is not written in the URL. (4) A click on a header toggles ascending and descending and never goes back to unsorted; «Restablecer vista» returns to the table's order. (5) A saved view may carry its own order; if it does not, it uses the table's. Defaults of today: Equipo, Usuarios and the backoffice's team, as support staff: person, A→Z; the access log and an account's sessions: when, newest first; invoices: date, newest first; the backoffice's companies: request date, newest first; Estructura as a list: unit, A→Z (the tree follows its hierarchy). |
| Rows | The name is a link and the whole row opens the record's drawer, with hover. On touch the whole card opens the record. |
| Selection | Checkboxes in line; the header one is always «Seleccionar todos», and its tooltip says «Quitar selección» while rows are chosen (no «Quitar selección» in the bulk bar). After choosing the whole page, «Seleccionar los 214» chooses every result. Changing filters or view clears the selection. The [bulk bar](components.md#bulk-bar) shows while any row is chosen; bulk actions run in batches of 50 ([ADR-0098](../adr/0098-code-conventions-and-api.md) point 10). |
| Pager | [Pager](components.md#pager): numbered pages with a rows selector on desktop, «Página 2 de 5» on touch ([ADR-0098](../adr/0098-code-conventions-and-api.md) point 9). |
| No results | Empty state "No members match" with «Quitar filtros», or «Borrar búsqueda y filtros» when a search is active too; distinct from the first-use empty state. |
| URL state | View, search, filters, page, page size and sort live in the URL: `?view=&q=&f.<group>=&page=&pageSize=&sort=`, the names the API takes. Reload, back and shared links restore the same list. Default values are omitted from the URL, and an absent parameter is its default value on the screen and on the server (page 1, «Filas: 50», the home view with its filters, the table's order; [ADR-0098](../adr/0098-code-conventions-and-api.md) point 9). An open drawer is also in the URL so it can be shared. |

<a id="lists-defaults"></a>
**Defaults in one place** (the person, 2026-12-12; ticket 349). Each list's defaults (page, rows per page, the maximum, the default order and the sortable columns) are defined once, in a place the client and the server both import (the generic pagination ones in `@workampo/protocol/list-query`, each list's next to its domain in `modules/<module>/src/domain/`; ticket 394, [list contract](../process/code-conventions.md#list-contract)). The screen's URL omits the defaults; the client sends the API the values already resolved (`page=1&pageSize=50&sort=name`), so a tab open from before a deployment or an old mobile app never gets something other than what it shows, and the TanStack Query key and the logs are stable; the server applies the same defaults when a parameter is missing (another client, a manual test). It is part of the lists' contract in [ADR-0098](../adr/0098-code-conventions-and-api.md) point 9, by its Update of 2026-12-18.

**Rows that stay after create or edit** (the person, 2026-12-12; ticket 349): a created or edited row stays in view until the person changes the query.

1. Editing: the row stays in its place with the new values, even if the order would move it. Nothing moves under the cursor.
2. Creating: the new row goes first on the current page, whatever the order.
3. If it no longer meets the filters or the search it stays visible, with an amber background (`--warn-bg`, no timer) until the query changes or the page reloads, and an amber mark with a dot under the name (`--warn-text`, one line): «No coincide con los filtros» or «No coincide con la búsqueda». The text stays because colour alone is not enough (colour blindness, screen readers). Selected wins over the amber; hover darkens it a little.
4. The toast says it: «Accesos guardados. Aisha ya no coincide con los filtros: sigue en la lista hasta que cambies la vista.» If it meets the view, the usual toast.
5. Everything is placed again when the person changes filters, search, order, view, page or page size, or reloads: the list is requested again and each row goes where it belongs.
6. The counter, the figures and the pager are the server's; the rows that stay do not count.
7. Deleting is the opposite: the row goes at once, with the fold effect of the [motion](#motion) rule. Bulk actions follow the same rule. Also in the backoffice (companies, team, users).
8. The highlight of a new or changed row: a soft background that fades in 1.6 s, none with reduced motion. In a row that no longer matches, the flash ends in its amber, not in transparent. If it was saved from a record panel that is still open, the flash waits until it closes. A state that lasts carries a signal that lasts; the flash only says «it changed».

In the real app, after saving the list is updated with the record the server returns (update the TanStack Query cache, [ADR-0073](../adr/0073-frontend-stack-and-rate-limiting.md)) instead of requesting it whole, and the rows that stay live in memory and are emptied by the next query change.

## Forms

- **Labels above** the field; help text under the field, linked with `aria-describedby`.
- Group related fields in a card with an `h2`; two columns on wide screens via an auto-fit grid (min 240 px), one column on phone.
- **Validation**: on blur for format errors, on submit for everything. Error under the field (what is wrong and how to fix it), `aria-invalid`. On submit with errors: a negative banner at the top with a **summary** linking to each field, and focus moves to it. A short form on a Card screen, and a create form ending in the save bar, has no summary: focus moves to the first field with an error (`Form` does it, unless the screen moved the focus to its summary).
- **Submit button** stays enabled and in ink; while saving it is the [busy button](components.md#buttons) with «Guardando…» and prevents double submit (ticket 209).
- **Settings** are grouped cards made for reading: one card per section, rows divided by a line. Each row is a loose option and saves on its own: a switch, select or segmented control when it changes, with «Activado» / «Desactivado» next to a switch; a text with the [field that saves itself](components.md#field-that-saves-itself). One with consequences asks for confirmation first. Settings that depend on each other and are seen together (a preview) are a group, saved together with the group's [save bar](components.md#save-bar) right under it, while the other rows keep saving on their own ([how it saves](#how-it-saves-by-screen); ticket 209, 2026-11-28; [ADR-0104](../adr/0104-how-editing-saves.md), ticket 542, 2026-12-18).
- **Create in a drawer, edit in its record**: creating goes in a **form** in a [drawer](#drawers-vs-dialogs), which ends in the [save bar](components.md#save-bar) docked as its foot; on save the panel closes and updates the list it came from without losing page, filters or scroll position; the new row is highlighted for a moment ([rows that stay](#lists-defaults)) and a toast confirms. Editing what exists is its **record**, field by field, which stays open ([record and form panels](#record-and-form-panels)). A long form may be a page with sections instead (ticket 209, 2026-11-28, replacing editing in the page). Card screens of one step (signing in, the access code, «Nueva empresa», accepting an invitation) keep their form with a primary submit and no save bar ([ADR-0104](../adr/0104-how-editing-saves.md)).
- **Errors in a drawer**: a field's error stays on the field, with an icon, and its help does not disappear. Unlike a page form, the summary goes at the bottom, next to the buttons, only with a server failure («No se han podido guardar los cambios. Comprueba la conexión y vuelve a intentarlo.») (ticket 209); with field errors the focus goes to the first one, as in a create form that ends in the save bar (ticket 542).

### Record and form panels

(The person, 2026-12-12 and 2026-12-16; tickets 349 and 453: «esto debe quedar anotado claro, las diferencias entre ambos tipos de edición y todos estos pequeños detalles; más que eso creo debe ser un componente reutilizable o varios según tipo».) The rule, its why and how to change it: [ADR-0104](../adr/0104-how-editing-saves.md) (the person, 2026-12-18, ticket 542: «la idea es que el user tenga claridad de como funciona todo en todo momento y que los agentes tambien tengan las reglas claras»). Terms ([glossary](../glossary.md#record-ficha-form-panel-settings-page)): a **record** (ficha) shows one record; each of its data saves on its own. A **form** gathers fields that save together with its button (creating, or data that only make sense together). The **panel** is the side container (drawer), which carries a record or a form. A **settings page** holds rows of loose options of a company, an account or a module. A record may also be a page; a form, a page or a short dialog. For the user nothing needs naming: with a border it can change, without one it is only read; with «Guardar» in view it still has to be pressed, without it it is already saved.

#### How it saves, by screen

(PRD #381; the person, 2026-12-18: «si, fija la regla»; [ADR-0104](../adr/0104-how-editing-saves.md), replacing the record's save bar of ticket 453.) This is applied, not debated per screen: a screen that does not fit is an exception the session takes to the person and, if approved, to the ADR ([design-ui](../procedures/design-ui.md#the-editing-rule)).

| What | How it saves |
|---|---|
| Editing what exists: a record, a settings page, any editing screen | Field by field. A text is the [field that saves itself](components.md#field-that-saves-itself); a select, a date, a checkbox, a switch or a segmented control saves when it changes ([control that saves itself](components.md#control-that-saves-itself)). The same ✓, and a toast with «Deshacer», except what cannot be undone |
| Data that only make sense together, in edit mode (settings that depend on each other) | A group: touching one of its fields shows the group's [save bar](components.md#save-bar) right under it, as wide as the group, with «Cancelar» and «Guardar»; the other fields of the screen keep saving themselves. Example: Ajustes de Ganado, where «Número de manejo» and «Nombre en pantalla» depend on each other («No usamos número de manejo» is not valid with the name by that number): both and their preview are one group, the preview changes at once and the bar saves or undoes both |
| An image shown as an avatar (the company logo, a unit's image, an animal's photo) | From the avatar itself, at once, with «Deshacer» ([avatar that changes its image](components.md#avatar-that-changes-its-image)). An image that is not an avatar (the public page's share image, 1200 × 630) keeps its drop zone |
| Creating something new | A form that ends in the [save bar](components.md#save-bar), with «Cancelar» and its button («Crear unidad», «Invitar», «Dar de alta»); nothing is saved until it is pressed. It opens clean and with no bar; the bar appears with the first change and its button can always be pressed: what is missing is marked on its field and the focus goes there, never a disabled button. «Cancelar» with something written asks «Seguir editando / Descartar». In a panel the bar is its foot; on a page it stays fixed at the bottom while scrolling, as wide as the form. The card screens of one step (signing in, the access code, «Nueva empresa», accepting an invitation) end in their primary button, with no bar |
| A datum of several parts (from–to dates, a holding period, an address) | A short dialog with its «Guardar»; an error between fields goes on the field that has it and nothing is saved |
| A change that affects others or loses data (moving, deactivating, deleting, a type whose new type has no place for fields already filled) | A dialog first, that says what changes; nothing is saved until it is confirmed |
| An action of a record (giving or removing an access, changing the role) | At once, with a toast and «Deshacer» (ticket 413) |

The save bar has two sizes, the create form's and a group's; there is never a bar for a whole page in edit mode, nor in a record's foot. Never two ways of saving on the same surface: a loose `Input` or `Select` in a record or a settings page, or a piece that saves itself in a form, fails a test ([edit surface](components.md#edit-surface)).

#### The panel and its type

The panel gets its type, `record` or `form`, and decides the focus, the foot, the question on closing and what happens after a change ([Drawer](components.md#drawer)):

| | Record | Form |
|---|---|---|
| Opened from | A click on the row (Equipo, Empresas, the backoffice's Equipo and Usuarios) | Invitar, Nuevo |
| Saving | Field by field, each with its ✓ and a toast with «Deshacer»; a group, with its bar under it; the actions, at once. No bar in its foot | The save bar docked as its foot from the first change, with «Cancelar» and «Crear …», «Invitar» or «Dar de alta» |
| After saving | Stays open with the result | Closes; the row is marked and the toast shows |
| Focus on open | On its title (announced, no ring); never a field, so opening it to look opens no keyboard on a phone | The first field; one with a value, cursor at the end, text not selected |
| Closing with something unsaved | «¿Descartar los cambios?» only while a group has changes or a text is changed and unsaved; otherwise it closes at once | «¿Descartar los cambios?», with «Seguir editando» and «Descartar», whether from «Cerrar», Esc or the bar's «Cancelar» |

A confirmation dialog puts the focus on the least dangerous action («Cancelar») or on the field where ELIMINAR is typed. On closing any of them the focus returns to what opened it.

**A record**: each of its data saves on its own ([how it saves](#how-it-saves-by-screen)). A text is the field that saves itself; a select, a date, a checkbox or a switch saves when it changes; its image, from its avatar. Each change shows its ✓ on the field and a toast with «Deshacer», which saves the previous value again; a new change replaces the toast. Data that only make sense together are a group with its bar under it, «Cancelar» and «Guardar»; a datum of several parts (from–to dates, a holding period, an address) opens a short dialog with its «Guardar»; an error between fields goes on the field that has it and nothing is saved. A change that affects others or loses data (moving, deactivating, changing a type whose new type has no place for fields already filled) asks in a dialog first, and the field shows the saved value until it is confirmed. Its actions (an access, the role) happen at once, with a toast and «Deshacer» ([toast](components.md#inverted-surfaces-toast-tooltip-save-bar)); ticket 413 builds the first. What cannot be undone (closing a session) has no «Deshacer»; what is serious (removing from the company) asks in a dialog; the last access cannot be removed (the ✕ disabled, its reason in the tooltip). With the list behind it, the flash of the changed row waits until the record closes and the row that no longer matches stays amber ([rows that stay](#lists-defaults)).

**The field that saves itself** is a text of a record or a settings page, never of a form ([component](components.md#field-that-saves-itself)): Enter or leaving saves it, Esc brings back what is saved, its right side is its state (the pencil on hover, `Enter` `Esc` once changed, a ✓ when saved) and nothing below it moves, except an error. The other controls that save themselves share its ✓ and its toast, with no keys or pencil: a change is the save ([control that saves itself](components.md#control-that-saves-itself)).

**Section action** (adding an access, an address…): a «+» icon-only button next to the section's title, with a tooltip and an accessible name («Dar acceso») ([component](components.md#section-action)).

**Icon or text: the emphasis goes where the risk is, not where the action is** (the person, 2026-12-13: «quiero todo más o menos así, algo explícito cuando sea peligroso o riesgo que no se vea o no se entienda»), inside a record, as the general [icon or text](components.md#buttons) rule says:

| Action | How it looks | Examples |
|---|---|---|
| Safe, the context explains it and it is usual | Icon only, with a tooltip and an accessible name | A section's «+», a ✕ that can be undone, the pencil, copy, close |
| The page's main one | A button with text | The action that gives the page its sense («+ Invitar», «Nuevo»), a form's «Guardar» |
| Dangerous or with no way back | A small red-bordered button with explicit text that opens its dialog, at the end, in the line of [risky actions](#destructive-actions) | «Quitar a …», delete, revoke |
| With a consequence that is not seen | A text that says it | «Se cerrarán sus sesiones», «Es su único acceso» |

A lone icon only if it is understood without the tooltip: a phone has no hover. A ✕ that cannot be undone becomes text or asks for confirmation. Two equal icons on one surface only if each is inside something that says what it refers to (the panel's title, a card with its title or a list row) and has its accessible name («Copiar enlace de invitación», «Copiar enlace de …»). Example: the «Invitación» card of a pending invitation's record (Equipo and the backoffice's staff) holds «Invitado por … · cuándo», the expiry, the link icon and «Renovar enlace» as text (it voids the previous one); cancelling the invitation goes in the line of risky actions at the end, like removing a person.

**What can be pressed looks pressable, without hovering** (the person, 2026-12-18, ticket 542; [ADR-0104](../adr/0104-how-editing-saves.md)): what does something or goes to another screen is a small bordered button ([secondary, small](components.md#buttons)); when it goes to another screen, with an arrow («Gestionar los accesos →»). What goes from a list to another screen sits under the list, as that button with a short text and an arrow, and its tooltip says what it opens: «Ver todo →» («Ver todo el historial de esta unidad»), «Gestionar →» («Gestionar los accesos en Equipo»). At the top right of a list stays only what acts on it right there (the «+» to add). Underline is only for a link inside a sentence ([buttons](components.md#buttons)). Never a text that looks like a grey note and is found only on hover. The name of something in a list, a tree or a table stays bold: the row already reads as what opens its record.

**Read-only**: whoever can only view a record or a setting sees texts ([data field](components.md#data-field)): no borders, pencils, «+», ✕, camera on the avatar or risky actions.

**The code checks it**: the surface (a panel or a page) gives its type to what it holds ([edit surface](components.md#edit-surface)); inside a record or a settings page a loose `Input` or `Select`, without the piece that saves itself or a group, warns in development and fails a test, and so does a piece that saves itself inside a form.

## Drawers vs dialogs

| Use a drawer when | Use a dialog when |
|---|---|
| Viewing or editing **a record** while keeping the list in context (member detail, company detail in the backoffice) | A **short decision** that blocks: confirm, choose, type DELETE |
| Content is long, has tabs (View / Edit) or sections | Content fits one screen with 1–3 fields |
| The user may move between records | The user returns to exactly where they were |
| State belongs in the URL (shareable) | Transient; not in the URL |

**The drawer is a layer of the same colour as the page body, in light and dark** (the person, 2026-12-12: «la regla debe ser que drawer es una capa del mismo color del cuerpo de la página tanto en light como dark y encima de eso lograr los demás efectos»; ticket 349), so `--drawer` is the page's own `--chrome`. On top of that layer everything behaves as on the page: boxes, tables and fields are surfaces; the scrim, the shadow and the start border say it is on top. In dark the scrim is 62 % black (in light 36 %): over a near-black page 36 % barely dims what is behind. Never stack a drawer on a drawer; a dialog may open over a drawer (e.g. remove member). On phone the drawer is full width and the dialog is a bottom sheet. The touch filters sheet is a dialog.

Every drawer of the app and the backoffice is the one [Drawer](components.md#drawer) of `packages/ui` (ticket 369):

- **It lives in the URL**: a page declares its drawers in its route by the name of their parameter (`drawers: [{ param: 'unit' }]`); `?unit=7` opens the page with that drawer open, so its link is shared like a page's, and Back closes it.
- **Help and link by its title**, as a page's ([page head](#page-head)): the «?» goes to the page's key plus the parameter's name (`/docs/settings/structure/unit`), and the link icon copies the URL with the drawer open. A drawer may declare another key or a section (`help: 'team#roles'`, `help: '#roles'` for a section of the page's article), `help: false` or `link: false`. `pnpm help:report` lists the declared drawers' keys too.
- **Closing it with changes** (the X, Esc or «Cancelar») asks «¿Descartar los cambios?» with «Seguir editando» and «Descartar» (danger, red); Esc on that question is «Seguir editando».
- «Anterior» and «Siguiente» between records are not built: PRD #11's P1 decides them, and if they come they are an option of the drawer, not of one screen.
- **Ready to be docked** (Post-MVP, PRD #388): its mode is `modal` (the only one the MVP uses: scrim, focus trapped, `role="dialog"`, `aria-modal`) or `docked` (beside the page, with no scrim or trapped focus, `role="region"` named by its title).

**Closing a drawer or a dialog** (the person, 2026-12-07; ticket 369). The rule lives inside the shared components, so every drawer and dialog has it without each screen doing it:

| Layer | A click outside | Esc |
|---|---|---|
| Drawer, viewing or editing | Never closes it: the scrim stays but does not respond | Closes it, through the unsaved-changes question |
| Dialog with fields (a reason, typing DELETE, choosing who takes the ownership) | Does not close it | Its cancel |
| Dialog without fields and with a cancel (confirm, warn, «Qué puede hacer», «¿Descartar los cambios?») | Its cancel | Its cancel |
| Dialog without a cancel (the [minimum version dialog](#new-version-available-d59)) | Nothing | Nothing |

Esc closes only the layer on top, as its own close would: a dialog over a drawer closes and the drawer stays; a menu open inside a drawer closes before the drawer. The filters, the command palette and the side menu close with a click outside, since nothing is lost. Why: a click outside is often accidental (dragging to select text, for example) and would lose what was typed, and one rule for every drawer is more predictable; Carbon, Atlassian and Salesforce do the same in their task panels.

**The page under an open drawer or dialog does not scroll** (the person, 2026-12-17; ticket 530). Neither the wheel over the scrim nor reaching the end of the panel's content scrolls the page; the bar's gap stays reserved, so the page does not jump on opening or closing. The panel's own content (a drawer's body, a long dialog) does scroll, and that scroll does not chain to the page. The rule lives in the shared styles and components (`html:has(dialog:modal)`, `overscroll-contain` on the drawer's body and the dialog), so every drawer and dialog has it.

## Motion

Everything that opens or closes has an effect, now and in every future screen; nothing moves for a user who asked for reduced motion (the person, 2026-12-07 and 2026-12-12; ticket 310). Every design says what opens or closes and which effect of this rule it takes ([design-ui](../procedures/design-ui.md#produces)).

**What appears over the page** enters once, from where it comes, and does not animate again while it stays open. It leaves at once, with no exit animation, so opening and closing in a row never chains two animations.

| What | Entrance | Duration |
|---|---|---|
| A menu that hangs from its button and opens downwards (the ⓘ menu of the sidebar's top row, the account menu of the screens without a sidebar, the company switcher) | Unfolds downwards: clipped from top to bottom, with opacity | `--motion-unfold` |
| A menu that opens upwards from the foot (the account menu of the sidebar and the side menu), and popovers | Moves 4 px away from its button (a menu above it rises), with opacity and scale from 0.98 | `--motion-fast` |
| Dialog and command palette, from `sm` | Grows: opacity and scale from 0.97 | `--motion-fast` |
| Bottom sheets: the dialog on phone, the touch filters | Rise from the bottom edge | `--motion-slow` |
| Drawers | Slide in from their own side | `--motion-slow` |
| Side menu of tablet and phone | Slides in from the start edge (from the right in RTL) | `--motion-slow` |
| Scrim | Opacity | `--motion-slow` |

The direction follows the side the menu really opens on (`data-side`), so a menu that Radix turns for lack of room enters from where it is. When Radix turns it while it is open (the page scrolls or the window shrinks), the entrance does not play again.

**What opens inside the page** (a section of the sidebar and the side menu, the company switcher's rows in the side menu, the figures of a table, a branch of a tree) unfolds and folds, pushing what is below, in both directions, with `--motion-section` (150 ms). The first is the menu section of ticket 446: it unfolds when it is opened or peeked and folds when it is closed or the peek ends.

**What does not move**: the content of the page; going from one page to another, where the new page appears at once with no fade or slide, since in a work app instant feels faster and the sidebar and header stay still (the person, 2026-12-12; the backoffice too); toasts; tooltips. The exceptions that already have their rule stay as they are: the [skeleton](components.md#skeleton)'s shimmer, the [app loader](components.md#app-loader)'s bar, the button's spinner and the [rail](#app-shell), which unfolds on hover.

**Reduced motion** (`prefers-reduced-motion: reduce`): nothing moves. Everything appears and goes at once, and neither the skeleton's shimmer nor the loader's bar runs. Components apply their entrance only through `motion-safe:`, and plain `animation` rules sit in `@media (prefers-reduced-motion: no-preference)`. The one exception is the static [app loader](components.md#app-loader)'s 300 ms wait before it shows (`app-loader-wait`): it is a delay, not motion, so it stays, and a fast load shows no flash of the logo.

**Tokens** (`tokens.css`): `--motion-fast` 140 ms, `--motion-section` 150 ms, `--motion-unfold` 180 ms, `--motion-slow` 200 ms and the curve `--ease-out` (`cubic-bezier(.2, 0, 0, 1)`), used by every entrance. A component never writes its own time or curve.

## Destructive actions

- **Risky actions are one line** ([ADR-0104](../adr/0104-how-editing-saves.md); the person, 2026-12-18, ticket 542): deactivating, deleting, removing, suspending, blocking, cancelling a plan or transferring the ownership go at the end of the page or the record as a single line of small red-bordered buttons, with no card and no consequence text ([risky actions](components.md#risky-actions)); transferring the ownership, which destroys nothing, goes with a normal border on the same line. The dialog each one opens says what happens and holds the real button. A page that exists only for that action («Eliminar mi cuenta») keeps its full text.
- The button names the action and object and ends in an ellipsis when another step follows («Quitar a Marc…», «Desactivar Finca El Robledal…»).
- The confirmation dialog states **what is lost and what is not** ("Marc loses access immediately… His account and other companies are not affected").
- **Irreversible** or high-impact actions (remove member, delete company) require typing **DELETE**: field labelled "Type DELETE to confirm"; the **danger** button stays disabled until it matches exactly.
- An action of a record (giving or removing an access to a thing, changing a role) happens at once with a toast and «Deshacer» instead of a confirmation; a change that affects others or loses data (moving, deactivating, deleting, removing a member from the company) asks first, even when it can be undone ([ADR-0104](../adr/0104-how-editing-saves.md), rules 4 and 5).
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
- Roles, «Suspendido» and navigation have no colour: see [colour with meaning](#colour-with-meaning). «Sin plazas libres» is an amber icon with «Ampliar plan».
- System pages say with colour what happened (ticket 280): a 40 px icon in a tinted circle at the left of the title, red for the 500, blue for the 404, amber for the 403 and maintenance. The icon is decorative, the title says it; the actions stay in ink.

### Colour with meaning

(The person, 2026-12-08; ticket 349: «que cada página tenga algo de color que no sean los botones de acción sino cosas con significado para el negocio o la lógica».) Every page of the app and the backoffice shows with colour something of the business or the logic. There is no decorative colour, and action buttons do not count.

- **A state is always its badge**, with the same name, colour and dot everywhere: tables and their cards on touch, the figures above a list, a record's panel, the filter options, the bars and legends of the home. Never loose coloured text and never coloured numbers. A badge comes from [`StatusBadge`](components.md#status-badge), so no screen picks a state's tone.
- **The tones:** green, active or correct; blue, pending or in progress; amber, asks for attention or time is short, and everything of the worKampo team; red, a failure, something blocked, rejected or expired; neutral, suspended and what has no state.
- **Urgency is amber only when it is tight.** Each element has its threshold: a worKampo team invitation, under 24 h; a company's, 2 days or less; the trial, 7 days or less; deadlines, 48 h or less; the card, 60 days or less; plan usage, from 80 %, and red when full.
- **Figures:** the state's badge above and the number in `--text`. Totals have no badge. **Filters:** see [Lists](#lists).
- **Where there is no colour:** roles (they have no palette; blue is already «pending»; a role is a category, so its badge stays grey and an icon before the name tells it apart: Propietario a crown, Administrador a shield, Miembro a person, Lector an eye; in the backoffice Administrador a shield and Soporte a headset; the same icon in tables, records, the history and the home greeting, inside the shared role badge so no screen picks its icon; the person, 2026-12-14); red on what is not an error (turning a unit off, handing over ownership, work counters); blue for the worKampo team, which is always amber; interaction states (the selected figure; the «unread» dot is the one exception, red as in the menu counters); what has no state (versions, invoices, profile data).
- **Menu counters:** a grey pill for pending work; red only for «unread».

## Cheap details, high value

When designing a screen, whoever designs looks for and proposes one or two low-cost details that save the user work or doubts, and says what each costs (the person, 2026-12-08; ticket 349: «detalles que cuestan poco pero producen mucho al user final»). For example: a copy button where someone would copy by hand; a ready-written text where they would have to write; a notice of what comes next or what is about to expire; a sensible default; colour that says something. Always inside the design system. The person chooses which ones go in. The UI section of the issue carries a «Detalles propuestos» line with them and their cost ([design-ui](../procedures/design-ui.md#produces)).

## The orange dot

The logo's orange dot (`--brand-orange`), as the signature of worKampo's voice at a moment of passage (entering, finishing something, an error), and rarely so that it does not tire (the person, 2026-12-08; ticket 349; [ADR-0070](../adr/0070-colour-commercial-emphasis-and-marketing.md)).

- **Where:** the main headline of each web page (home, news); the titles of card pages, in the app and in the backoffice (enter, check your email, choose a company, create a company, the error pages; the backoffice's «Entrar» too: the person, 2026-12-17, «a Entrar en el Backoffice le falta el punto naranja al final del título», and asked for the colour, «Naranja, como la app»); success titles such as «Ya estás en Business».
- **Where not:** the titles of the pages inside the app's and the backoffice's shell (seen daily); after a «?», a «…» or a company's or a person's name; lists, tables, badges, buttons, notices and empty states; emails sent by someone else (the sign-in code is sent by WorkOS).
- **At most one per screen.** A circle in the logo's orange, sized to the text so it reads as a full stop. It is decoration: a screen reader does not read it.

## New version available (D59)

Every API answer says which version of the SPA is deployed (`X-App-Version`, a hash of the SPA's files) and, in an emergency, the oldest build still allowed (`X-Min-Client-Version`, the ISO date of that build). The client compares them with its own build; it never uses either value as a destination.

- **E1 reload on the next navigation.** When a newer version of the SPA is deployed, the next navigation to another screen reloads the page at its destination, which is always a path of the app. The user sees no message, only the first-load app loader if it takes more than 300 ms. At most one reload per new version, and only on a navigation: never from a timer or an answer.
- **E2 nothing changed for the SPA.** A deploy that does not touch the SPA's files keeps the same version, so navigating does not reload.
- **E3 never over unsaved changes.** While something is unsaved (a save bar in view, or a text changed and not yet saved) there is no reload and no notice; the first navigation after the user saves or discards reloads.
- **E4 a failed code load.** When a screen's code fails to load, the page reloads once, without a message. If it fails again, the 500 page of [components.md](components.md#system-page) shows, without a reference line: the failure is the browser's and the server has no event for it.
- **E5 notice after 30 minutes.** 30 minutes after a new version is detected without navigating, an ink [toast](components.md#inverted-surfaces-toast-tooltip-save-bar) shows the reload icon, «Hay una versión nueva» and the text button «Recargar» (`Toast tone="info"`; in the dark theme the toast is light, like the others). It replaced the blue floating banner, whose blue said nothing (ticket 313). Once at the root route, after the screen: at the bottom centre, 24 px from the edge, max width 440, over the shell and every card screen, never on the system pages. It cannot be closed: closing it would keep the old version, and the next navigation reloads anyway. It stays until the page reloads (its button or the next navigation) and hides while the save bar is visible. Its `role="status"` container is always in the DOM; it never takes the focus and is the last stop in the tab order.
- **E6 minimum version.** When an answer brings a minimum later than the date of the user's build, a blocking `AlertDialog` shows «Recarga para continuar», «Hay una versión nueva de worKampo y esta ya no se puede usar.» and one primary button «Recargar», busy (`aria-busy`) until the page unloads. Only that button closes it: Esc, the scrim and a click outside do nothing, and it has no close button. It shows on every screen except the system pages, also while something is unsaved, and it wins over the E5 notice. On a phone it is a bottom sheet with a full-width 44 px button.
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
- **Darker dark** (the person, 2026-12-12: «C, el más oscuro»; ticket 349): the page is `#0f0f11`, surfaces `#18181b`, hover `#202024`. Not pure black: it leaves trails on OLED and no room for the levels. Each level (page, card, hover) is a step lighter than the one below, since in dark that difference alone separates a card from the page. The text is `#ececec`, not near-white, so it does not dazzle on near-black; the soft state fills are a little more opaque, since translucent whites lose weight on a darker background.
- **Borders in four levels** (contrast against `#0f0f11`): rows, white 8 % (1.2); container (tables, cards, the drawer's boxes), `--border` 14 % (1.5); control (secondary buttons, filters, segmented, empty states, `kbd`), `--border-hard` 24 % (2.1); field, `--field-line` (3:1: the text already identifies controls, but a field's fill does not tell it from the background). A risky action keeps its red border on its own small button ([risky actions](components.md#risky-actions)), with no card around it.
- **Fields alternate with their background, light and dark, never only a border.** On the page body or the drawer the fill is `--surface`; on a surface (card, table, dialog, menu) it is the soft fill `--field-soft` (`--field-bg` takes it from the surface).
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
