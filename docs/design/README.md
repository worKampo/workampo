# Design

The visual language, components, patterns and copy rules for every user interface in this repo: the company app and the backoffice (Vite + React SPA, shadcn/ui, Tailwind v4) and the public pages (Astro). It is the prerequisite of the UI/UX designer role (ADR-0093).

## Principles

| Principle | Rule |
|---|---|
| Grey chrome, white surfaces | The shell (sidebar, topbar, page background) is grey `--chrome`. Content sits on white `--surface` islands (cards, tables, dialogs). In dark mode the chrome is near-black (`#0f0f11`) and surfaces are one step lighter (`#18181b`); the drawer is a layer of the page's own colour, in light and dark; fields alternate with their background ([patterns](patterns.md#dark-mode)). `scripts/token-contrast.test.mjs` checks text at 4.5:1 and field borders at 3:1 on every background, in both themes (ticket 208). The pinned sidebar shares the chrome with the page and is separated by a soft shadow, not a line (ticket 215). |
| Ink is the accent | Primary buttons, focus rings, selected states and progress use ink (`--ui`). The only other colour with a role is `--commercial` for a business moment, one per screen ([patterns](patterns.md#commercial-emphasis-adr-0105), ADR-0105). worKampo's landing has colours of its own ([patterns](patterns.md#marketing-pages-adr-0087)). |
| Colour only for meaning | Green `--pos`, blue `--info`, red `--neg` mark state (badges, banners, charts). Amber `--warn-*` is for the worKampo team, attention and urgency; sky `--commercial` for business moments. Never colour for decoration in the app, and a state is always its [badge](components.md#status-badge) ([patterns](patterns.md#colour-with-meaning)). |
| Inverted feedback | Toast, tooltip and save bar use ink background with inverted text. |
| One typeface | IBM Plex Sans 400/500/600, self-hosted in production (no font CDN on `/login`, ADR-0093). |
| Tabular numbers | `font-variant-numeric: tabular-nums` everywhere, so figures align in tables and KPIs. |
| Accessible by default | WCAG 2.2 AA (ADR-0093): visible focus, 44 px targets on touch, labels on every control, `prefers-reduced-motion` and forced colours respected. |

### Type scale

| Use | Size / line height · weight |
|---|---|
| Display (public pages) | 48/52 · 600 (tablet 40/44, phone 32/38) |
| Lead (public pages) | 17/26 · 400 (phone 15/24) |
| Page title `h1` | 26/32 (touch 24/30), tokens `text-title` and `text-title-touch` · 600, tracking -0.02em (ticket 209) |
| KPI value | 24/32 · 600 |
| Section title `h2` | 16/24 · 600 |
| Card title `h3` | 13/20 · 600 |
| Body (app base) | 13/20 · 400, colour `--text-1` |
| Meta, help, errors | 12/16 · 400 |
| Overline | 11/16 · 600, tracking 0.06em, uppercase in copy |

### Geometry

Sidebar 256 px (rail 64, off-canvas 280) · touch topbar 56 px · controls 36 px desktop, 44 px touch · radius 6 controls, 8 cards and overlays, 4 inner pieces and skeleton, 12 the phone's bottom sheet, 999 pills · pages 880 px, a page with a table from 1280 px up to the screen by its visible columns · gaps mostly 8, 12, 16, 24, 32.

## Where the canvas lives

The original screens are in the claude.ai design canvas **"SaaS Base · Pantallas"**: <https://claude.ai/artifact/5b46Drc9rY8rk95LY5XBAi>. It is **private**: only its owner can open it; ask for access or a screenshot. Every screen has light/dark and desktop/tablet/phone variants.

What wins when sources differ:

| Topic | Source of truth |
|---|---|
| Tokens | The canvas `ds.css`; [`tokens.css`](../../packages/ui/src/styles/tokens.css) is fixed in a PR to match it |
| Screens not built yet | The canvas |
| Screens already built | **The implemented app** plus the rules in this folder. The canvas and the prototype are not kept as a mirror of the app; they are for proposing changes, always starting from a screenshot of the current app |

Placeholders such as `[YOUR PRICE]` in the canvas are undecided content, not copy (see [content.md](content.md)).

## How the docs are used (ADR-0093)

| Step | Use |
|---|---|
| PRD (prototype) | Prototypes reuse the tokens, components and shell from here, so they look like the product. |
| Specify | The UI section in the issue, next to the intent ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)), states the **UI change level** (below), lists every screen state from [patterns.md](patterns.md#screen-states) and names the components from [components.md](components.md). Anything not covered here is level 3. The person approves it in moment 1 ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)), together with the examples. |
| Implement | `tokens.css` is the single source of tokens: apps import it from `packages/ui`, never copy or override it per app. shadcn components are adapted as described in `components.md`, and apps use only scale classes, no arbitrary Tailwind values (ADR-0098). |
| Verify | The `ui` pass of the [reviewer](../agents/reviewer.md) checks screenshots (light/dark × desktop/phone) against the approved screenshots in the issue and these docs, and fills the matrix in the issue's "Work log" comment. A deviation is either fixed or proposed as a change to these docs in the same PR. |

### UI change levels (ADR-0093)

| Level | Change | Approved in moment 1 |
|---|---|---|
| 0 | Nothing visible | Nothing |
| 1 | Within an existing pattern: a field, a column, a text, a state | A description in the issue's UI section naming the pattern, and a mockup of the changed state (since 2026-12-05, [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)) |
| 2 | A new screen, or a major change to an existing one, using existing patterns | A mockup with every state (empty, loading, error, no access, phone, dark); for a change, before and after side by side |
| 3 | A pattern or component that is not in this folder | Level 2 plus the proposed pattern or component and why; the change to `patterns.md` or `components.md` ships in the same PR. The ticket is at least M |

Mockups are HTML in the prototype (outside the repo); the approved screenshots go in the issue's UI section. During implementation, an adjustment within the pattern that does not change what the screen does is the agent's call (before/after screenshots in "Decisions made"); anything that contradicts the approved mockup stops the agent and goes back to the person.

## Brand

The worKampo logo marks the platform, never a customer company: inside a company's app and on its public page the company's own logo leads. Its colours (sky `#4AACDF`, green `#42843C`, orange `#F2760A`) stay in the logo; in the app only the sky, as `--commercial`, marks a business moment ([ADR-0105](../adr/0105-visual-language.md)), and the landing keeps its orange for small round pieces ([ADR-0087](../adr/0087-theme-and-type-of-workampos-web.md)).

| File in [brand/](brand/) | Where |
|---|---|
| `logo-color.svg` | Platform header and sidebar, next to the app name in IBM Plex Sans: landing, sign in, company picker, create company, system pages, backoffice; and the app loader, at 96 px ([components](components.md#logo-mark)). Transparent, with the K cut out, so it works on light and dark |
| `logo-minimal-adaptive.svg` | Favicon: the minimal mark in one colour on transparent, ink in light mode and white in dark, after the browser's theme (the tab bar is the browser's). The full logo loses its detail at 16 px |
| `logo-minimal-icon.svg` | App icon (iOS, Android, PWA): the minimal mark on sky, with the white K, the green line and the orange dot. Opaque, because home screens fill or mask transparency |
| `logo-icon-light-180.png`, `-192.png`, `-512.png` | GitHub avatars |
| `logo-mono-black.svg`, `logo-mono-white.svg` | The "Made with worKampo" mark in the footer of a company's public page, light and dark |

The full kit, with every size and variant, lives outside the repo; add a file here only when a screen needs it.

The app name the user sees, «worKampo», is `APP_NAME` in `packages/i18n`, its only place (ticket 238): i18next passes it to every text as `{{appName}}`, the tab title and the `Logo` read it, and the web build writes it into `index.html` (`%APP_NAME%`) and `manifest.webmanifest` (made from `apps/web/manifest.template.json`). A test keeps it out of `index.html` and the locale texts. Other global brand texts, such as a slogan, go next to it when they exist. Internal names (repo, `@workampo/*` packages, Workers, providers) do not follow it.

The web serves the favicon and app icons from `apps/web/public/`, linked from `index.html` and `manifest.webmanifest`: `favicon.svg` is a copy of `logo-minimal-adaptive.svg`, `favicon-16.png` and `favicon-32.png` its ink version (a PNG has one colour), and `apple-touch-icon.png` (180), `icon-192.png` and `icon-512.png` are `logo-minimal-icon.svg` rendered at those sizes. A change to either SVG here is copied and rendered there too.

## Files

| File | Content |
|---|---|
| [brand/](brand/) | The worKampo logo files the product uses ([Brand](#brand)) |
| [tokens.css](../../packages/ui/src/styles/tokens.css) | Light and dark tokens, mapped to shadcn variables and Tailwind v4 utilities |
| [components.md](components.md) | Each component: anatomy, sizes, variants, states, a11y, shadcn base |
| [patterns.md](patterns.md) | Shell, navigation, lists, forms, overlays, destructive actions, screen states, staff session, responsive, dark mode |
| [content.md](content.md) | Voice and tone, labels, errors, empty states, formats, i18n |
| [mobile.md](mobile.md) | The native phone app: only what is specific to it, linking to the rules both platforms share |
| [../adr/0105-visual-language.md](../adr/0105-visual-language.md) | Why this visual language (ADR-0105) |
| [../adr/0087-theme-and-type-of-workampos-web.md](../adr/0087-theme-and-type-of-workampos-web.md) | The look of worKampo's own web: landing, help, changelog and legal (ADR-0087) |
