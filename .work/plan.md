PRD #381 · Ticket #446 · Branch: feature/446-menu-lateral-inicio-y-buscar-arriba

The examples, the UI and the Security sections of the issue are the spec; this plan only places them in the code.

## Seams and sharing

- **No provider, no adapter, no server code, no API.** Everything is client-side, in the web view and in `packages/ui`.
- **`packages/ui/src/layout/app-shell/`** (the shell, shared by the app and, later, the backoffice of #335):
  - `AppShell` slots become: `company` (the header; the backoffice brings its own), `home` (the Inicio link), `tools` (the right side of the top row, in order: notifications, about, search; each optional), `nav` and `user` (the foot). `SearchRow` becomes `TopRow`: Inicio at the start, the tools at the end; a column on the rail. `search` and `notifications` keep their places inside `tools`, drawn only when given.
  - New `HomeLink` (items/): the Inicio pill, `aria-current` and `--nav-active` on its page; icon only on the rail; 44 px in the side menu.
  - `AboutButton` becomes an icon button (ⓘ, 36 px, 44 px below 1024) with a tooltip equal to its name; its menu opens downwards (`MenuScope side="bottom"` around the top row only; the foot keeps `side="top"`).
  - New `NavSection` (items/ or sections/): the section button (`aria-expanded`, chevron), its options as `NavItem`s indented and without icon, peek (300 ms in, 250 ms out, mouse only), the current-page bar on the section while closed, the unfold and fold with the new token, nothing moving with reduced motion. Renders nothing without options. On the rail it is a `NavItem` link to its first option.
  - The header button: three states (unpin, pin, unfold), the crossed-pin icon added to `AppShellIcons`; the unpin one shown only on hover or focus inside the sidebar (`can-hover`), always on touch. `CompanyLink` loses `meta` in the app; it takes a `tooltip` text shown always (not only when cut), and the name leaves room only while the button shows.
  - Ctrl + \ (⌘ + \ on macOS): one `keydown` listener on `document` in `Sidebar`, active only at ≥ 1024 and while no modal dialog is open; `ctrlKey || metaKey`, never `altKey`; `key === '\\' || code === 'Backslash'`.
  - Side menu: the same `TopRow` and sections at 44 px; swipe towards its start edge (end in RTL) more than 60 px closes it (pointer events on the dialog panel, `touch-action: pan-y`).
  - Scroll: only the list scrolls; the header, the top row and the foot stay. The thin scrollbar is a class in `packages/ui/src/styles/styles.css` (CSP: no inline styles).
  - **Memory**: `useShellMemory(scope)` in `packages/ui`, `scope` given by the caller (`app:<slug>:<userId>`), stored under `workampo:menu:<scope>` as `{ collapsed: boolean, open: Record<string, boolean> }`, read synchronously at mount, validated (unknown keys and non-booleans dropped), every access in `try`. `clearShellMemory()` removes every `workampo:menu:` key and the old `workampo:sidebar`.
- **`packages/ui/src/overlays/menu/item/menu-icons.tsx`**: new `help` («?» in a circle, the page help's icon) and `megaphone`; `spark` stays, kept for AI.
- **`packages/ui/src/styles/tokens.css`**: the token of what opens inside the page (about 150 ms), named in the motion rule.
- **`modules/_core/src/app/web/`**:
  - `companies/workspace/company-shell/company-shell.page.tsx`: drops `useRail` and `workampo:sidebar`; uses `useShellMemory('app:' + slug + ':' + me.id)`; passes the company with the tooltip «name · role» and no `meta`; `home` = the router's `HomeLink`; `tools` = `AboutMenu`; `user` = `AccountMenu` only.
  - `menu.tsx`: the module's `MenuSection` keeps its `Items`; the core's items no longer include Inicio. The Empresa section is defined in the core (`_shared/menu/`): its order (Ajustes, Estructura, Equipo, Roles, Historial, then Página pública after the MVP) and an empty list of entries; each page ticket adds `{ key, label, to, canOpen(role) }`. With no entry it renders nothing.
  - `companies/workspace/company-shell/about-menu.tsx`: the help item with `help`, «Novedades» with `megaphone`.
  - `_shared/account-menu/account-menu.tsx`: after a successful sign-out, `clearShellMemory()` (also from the card screens). Not in `app/use-cases`, which may not depend on the web (dependency-cruiser).
- **Texts** in `modules/_core/src/i18n/locales/{en,es,ca}/companies.json`: `shell.unpin` «Soltar menú lateral», `shell.pin` «Fijar menú lateral», `shell.expand` «Desplegar menú lateral», `shell.shortcut` with the key, `shell.company_tooltip` «{{company}} · {{role}}», `shell.sections.company` «Empresa»; `shell.collapse` goes. Every user-visible text through i18n.
- **No pure rule goes to `domain/`**: which Empresa page a role can open belongs to each page's ticket; the shell only hides a section with no options.

## Data model

None.

## API contracts

None. The company context (`name`, `slug`, `role`, `defaultLanguage`) and `me.id` are enough; the key uses the slug, so a future slug change only resets the menu's memory.

## Migrations

None.

## Flags

None.

## Analytics events

None.

## Risks

- **Existing protected scenarios change**: `companies-92-1` (the role under the company), `92-6` and `196-2` (Inicio moves to the top row), `92-7`, `196-1` (the header button's names), `196-3` (tab order) and `266-1` («Sobre worKampo» moves up). The approved intent changes them; the test designer edits them in the first wave, before any code, so no `Reopen` is needed.
- **Empty list today**: with Inicio in the top row and no Empresa entry, a `<nav>` around the list alone would be an empty landmark. The `<nav aria-label>` wraps the top row and the list, so it always holds Inicio and the next tickets only add entries; the list itself draws nothing while empty.
- **Peek and the floating rail share pointer timers**: separate hooks (`useRailPeek`, a new `useSectionPeek`), each clearing its own timer on unmount.
- **Ctrl + \ on layouts**: on a Spanish keyboard the physical key gives `ç` with `code === 'Backslash'`; AltGr reports `ctrlKey && altKey` on Windows, so `!altKey` keeps AltGr + key typing `\`.
- **Section animation and unmounting**: folding must play before the options leave the DOM; closed options are out of the tab order and the accessibility tree (`hidden` or unmounted after the fold).
- **jsdom**: no layout, no `matchMedia` by default, no pointer types: tests drive `pointerType: 'mouse'` events and fake timers, as `app-shell.rail.test.tsx` does today.
