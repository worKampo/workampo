---
status: accepted
date: 2026-12-18
related: [31, 47, 50, 54, 66, 70, 85, 93, 103, 104]
---

# ADR-0105: Visual language

## Context

Consolidation of the visual language, done in [ticket 543](https://github.com/worKampo/workampo/issues/543), by the rule of [the ADR index](README.md) ("Consolidating", ticket 399). Reading how the app looks today meant reading four chained ADRs: [ADR-0066](archive/0066-design-system.md) (the base), [ADR-0085](archive/0085-smaller-radii-and-softer-fields.md) (radii, fields, the blue of «working» and the new-version notice, which change 0066), [ADR-0103](archive/0103-fields-as-a-ring-and-a-fill-that-alternates.md) (the fields, which change 0085) and [ADR-0070](archive/0070-colour-commercial-emphasis-and-marketing.md) (the single accent, the brand and the themes, which change 0066). Whoever read only one took an old rule.

This ADR holds everything still in force of the four, by topic, and **changes no decision**: the person accepted the consolidation on 2026-12-18 («Sí, prepárala», «Sí, créalo»). The only addition is the hover and the press of the buttons (point 5), a small touch the person chose on the same day for [ticket 543](https://github.com/worKampo/workampo/issues/543). What is left out is what no longer rules: the history of the bottom line of the fields, the old paths of `packages/ui`, the design canvas as the reference and the notification count without a token.

The values live in [`packages/ui/src/styles/tokens.css`](../../packages/ui/src/styles/tokens.css); components, patterns and copy rules in [`docs/design/`](../design/README.md).

## Decision

### 1. Base: neutral chrome, white surfaces, ink as the accent

- The app is monochrome: a neutral grey chrome, white surfaces and **ink as the accent** of the main action. Companies bring their brand to their own pages, not to the app.
- Ink is the token `--ui`, not `--accent`: shadcn uses `--accent` for hover surfaces.
- One typeface, **IBM Plex Sans** (clear tabular figures for data-heavy screens), **self-hosted**: nothing from a third party is requested on `/login` ([ADR-0093](0093-agents-and-harness.md)).
- One set of tokens for the app, the backoffice and the Astro pages, mapped onto the shadcn variables so its components need few overrides; dark mode is a second token set, not a second design. The theme preference defaults to **System** (`prefers-color-scheme`).
- Accessibility, WCAG 2.2 AA, the staff banner and the focus states included: no text or controls at 40–50 % opacity (contrast), select chevrons in a token colour, `aria-modal` with labelled dialogs and drawers, and the accessible amber **staff banner** of an «Enter as» session ([ADR-0050](0050-enter-as-staff-impersonation.md)) with its text in `--warn-text`.
- Confirmed with this language: skeletons after about 300 ms, format validation on blur, an Undo toast for reversible actions, the amber usage bar at 80 %.

### 2. Colour with a meaning

- Colour has three reasons: **data**, **status or alarm** and a **business moment**. Primary buttons, links, focus and selection stay ink. Avatars and the orange dot are the two exceptions, each with its rule below.
- **A business moment** uses one commercial colour, `--commercial`, the logo's sky (the end of a trial, «Upgrade», the recommended plan, a «New» badge), with `--on-commercial`, `--commercial-bg`, `--commercial-border` and `--commercial-text`, light and dark. Never green or orange, which read as «OK» and «warning». **At most one per screen**, always as a fill, a band or a ring; a small badge alone is `--info`. Sky sits apart from `--info` (indigo `#2C48A8`) by hue and by shape, so a business moment does not read as information. Contrast, measured: ink on sky 7.43:1; `--commercial-border` 3.84:1 on white and 3.47:1 on the chrome; `--commercial-text` 5.45:1 and 4.92:1; sky on the dark surface 7.68:1.
- **Work in progress is blue**: every spinner and the app loader's bar are `--info` (7:1 on white and on the page grey), except inside the primary and danger buttons, where blue does not show and the spinner takes the text colour. The skeleton stays grey. Blue says «working».
- **Avatars**: a colour from a fixed palette of six (`--avatar-1..6`) identifies a person or company by its initials. It is not data, status or a business moment; the hues avoid positive, negative, warning, info and commercial. Palette and contrast in [`components.md`](../design/components.md#avatars).
- **The orange dot**: the logo's orange is a full-stop dot in the titles named by the [orange dot rule](../design/patterns.md#the-orange-dot), the card pages of the app and of the backoffice included, not only the web; at most one per screen, never in the titles of the pages inside their shell.
- **The new-version notice** is an ink toast with the reload icon and the text button «Recargar», not the blue floating banner; the banner has no `floating` variant.

### 3. Measures

- **Radii**: controls 6 px; cards, dialogs and overlays 8 px; inner pieces and the skeleton 4 px; the phone's bottom sheet 12 px; the card screens' account button 8 px. Kbd, tags and pills keep theirs. In `tokens.css`, `--radius` is 6 px and `rounded-xl` is 8 px.
- **Heights**: inputs and buttons 36 px on desktop and 44 px on touch. The other sizes are in [`components.md`](../design/components.md#buttons).

### 4. Fields

- **Text fields** (`Input`, `Select`, `InputGroup`) have a 1 px `--field-line` on the four sides, the lightest grey that reaches 3:1 (WCAG 1.4.11) on white, the drawer and the page grey. Disabled: no fill and a dashed line.
- **Hover** changes only the frame, to `--field-hover-border`; there is no 2 px bottom border.
- **Focus is a ring** around the whole field: the frame in `--ui` and a 3 px halo outside it (`--shadow-field-focus`). **Error** is the frame in `--neg`, which wins over hover and focus; with the focus, a solid 3 px halo in `--neg` (`--shadow-field-error-focus`), because the translucent `--neg-border` gave the halo only 1.5:1 and the focus must stay at 3:1. Both are shadows, so nothing moves; it is the same language as the focus of buttons and links.
- **The fill alternates** with what the field sits on: `--field-bg` is `--surface` on the page and on the drawer (which has the page's colour), and the soft fill `--field-soft` on a card, a dialog and a menu.

### 5. Buttons

- **Icon buttons**: on a screen with a mouse a secondary icon button has no border until hover or while its menu is open; on touch it always has it.
- **Hover has no colour** (the person, 2026-12-18, ticket 543): buttons stay monochrome. On hover the secondary button, with its border and text in ink, fills with ink at 7 % and the quiet one at 10 %; the primary, danger and staff buttons keep their own hover. **Pressing sinks** every enabled, not busy button a little (`translateY(1px) scale(.97)`, 80 ms); with reduced motion nothing moves. Variants and their use: [`components.md`](../design/components.md#buttons).
- The other half of how buttons look is in [ADR-0104](0104-how-editing-saves.md): what can be pressed looks pressable (a small bordered button, with an arrow when it goes to another screen), risky actions as one line of red-bordered buttons, and the one rule for tooltips.

### 6. Themes

- **The app and the backoffice** keep light and dark.
- **Marketing pages and a company's public page are light only** and do not follow the visitor's system. Letting each company choose a theme for its public page is for later ([PRD #12](https://github.com/worKampo/workampo/issues/12)).

### 7. Marketing pages and their limits

- Marketing pages (the worKampo landing, pricing, the marketing site, and help or changelog pages that sell) have **free rein** with the logo palette (sky `#4AACDF`, green `#42843C`, orange `#F2760A`; tokens `--brand-*`, light only), illustration and graphic resources, without overdoing it. Limits: **one accent per section**, the primary button in ink, WCAG 2.2 AA (sky and orange never as text on a light background), and light pages (static HTML, no heavy media).
- **Not marketing pages**: sign in and create company (the product: monochrome with the logo) and a company's public page (its brand is the company's).

## Consequences

- Good: the look of the product reads in one place, and an older ADR cannot be read by mistake: the four are archived as `superseded by ADR-0105`.
- Good: one accent (ink) makes the main action obvious and keeps green, blue and red unambiguous as status colours; one visual language for the focus of fields, buttons and links.
- Good: fewer tokens for fields and one place for the focus mark; the drawer, the page and the fields follow the same rule in light and dark.
- Bad: several shadcn components need adaptation (outline buttons, inverted toast and tooltip, bottom-sheet dialog on phone, sidebar active versus hover); `components.md` lists them.
- Neutral: the sources of truth stay `tokens.css` and [`docs/design/`](../design/README.md).

## Updates

- 2026-12-25 (the person, 2026-12-24: «Sí, aplícalo todo», [ticket 435](https://github.com/worKampo/workampo/issues/435)): [ADR-0087](0087-theme-and-type-of-workampos-web.md) replaces in part three points for worKampo's own web: **1**, IBM Plex Sans everywhere (the landing uses Archivo and Source Sans 3); **6**, marketing pages light only (the landing is always dark; help, changelog and legal follow the app's theme); **7**, the free use of the logo palette and the primary button in ink (the landing has its own colours and a yellow main button). The three still apply to a company's public page.
