---
status: accepted
date: 2026-12-18
related: [31, 47, 50, 54, 66, 70, 85, 93, 103]
---

# ADR-0105: Visual language

## Context

Consolidation of the visual language, done in [ticket 543](https://github.com/worKampo/workampo/issues/543), by the rule of [the ADR index](README.md) ("Consolidating", ticket 399). Reading how the app looks today meant reading four chained ADRs: [ADR-0066](archive/0066-design-system.md) (the base), [ADR-0085](archive/0085-smaller-radii-and-softer-fields.md) (radii, fields, the blue of «working» and the new-version notice, which change 0066), [ADR-0103](archive/0103-fields-as-a-ring-and-a-fill-that-alternates.md) (the fields, which change 0085) and [ADR-0070](archive/0070-colour-commercial-emphasis-and-marketing.md) (the single accent, the brand and the themes, which change 0066). Whoever read only one took an old rule.

This ADR holds everything still in force of the four, by topic, and **changes no decision**: the person accepted the consolidation on 2026-12-18 («Sí, prepárala», «Sí, créalo»). The only addition is the hover and the press of the buttons (point 5), a small touch the person chose on the same day for [ticket 543](https://github.com/worKampo/workampo/issues/543). What is left out is what no longer rules: the history of the bottom line of the fields, the old paths of `packages/ui`, the design canvas as the reference and the notification count without a token.

The values live in [`packages/ui/src/styles/tokens.css`](../../packages/ui/src/styles/tokens.css); components, patterns and copy rules in [`docs/design/`](../design/README.md), which stay the source of truth for any number this ADR does not give.

## Decision

### 1. Base: neutral chrome, white surfaces, ink as the accent

- The app is monochrome: a neutral grey chrome, white surfaces and **ink (`--ui`) as the accent** of the main action, focus, selection and progress. The company brings its brand to its own public page, not to the app, and the worKampo logo marks the platform, never a customer company.
- One typeface, **IBM Plex Sans** (clear tabular figures for data-heavy screens), **self-hosted**: nothing from a third party is requested on `/login` ([ADR-0093](0093-agents-and-harness.md)).
- One set of tokens for the app, the backoffice and the Astro pages, mapped onto the shadcn variables so its components need few overrides; dark mode is a second token set, not a second design. The theme preference defaults to **System** (`prefers-color-scheme`).
- Accessibility first, WCAG 2.2 AA: visible focus, no text or controls at 40–50 % opacity, select chevrons in a token colour, labelled dialogs and drawers (`aria-modal`), the amber **staff banner** of an «Enter as» session ([ADR-0050](0050-enter-as-staff-impersonation.md)) with its text in `--warn-text`.
- Kept from the first design: skeletons after about 300 ms, format validation on blur, an Undo toast for reversible actions, the amber usage bar at 80 %.

### 2. Colour with a meaning

- Colour has four reasons and no other: **data**, **status or alarm** (green, red, amber and blue are never decoration), a **business moment** and **identity** (avatars). Primary buttons, links, focus and selection stay ink.
- **A business moment** uses one commercial colour, `--commercial`, the logo's sky (the end of a trial, «Upgrade», the recommended plan, a «New» badge), with its tokens `--on-commercial`, `--commercial-bg`, `--commercial-border` and `--commercial-text`, light and dark. Never green or orange, which read as «OK» and «warning». **At most one per screen**, always as a fill, a band or a ring; a small badge alone is `--info`. Sky sits apart from `--info` by hue and by shape.
- **Work in progress is blue**: every spinner and the app loader's bar are `--info` (7:1 on white and on the page grey), except inside the primary and danger buttons, where blue does not show and the spinner takes the text colour. The skeleton stays grey.
- **Avatars** take a colour from a fixed palette of six (`--avatar-1..6`: violet, plum, slate, brown, teal, olive) from the initials of a person or company. It is identity, not data, status or a business moment; the hues avoid positive, negative, warning, info and commercial, and the initials reach AA.
- **The orange dot** (`--brand-orange`) is the full stop of the titles named by the [orange dot rule](../design/patterns.md#the-orange-dot): the web's headlines and the titles of the card pages of the app and of the backoffice, at most one per screen and never in the titles of the pages inside their shell.
- **The new-version notice** is an ink toast with the reload icon and the text button «Recargar», not a coloured banner.

### 3. Measures

- **Radii**: controls 6 px; cards, dialogs and overlays 8 px; inner pieces and the skeleton 4 px; the phone's bottom sheet 12 px; the card screens' account button 8 px. Kbd, tags and pills keep their own. In `tokens.css`, `--radius` is 6 px and `rounded-xl` is 8 px.
- **Heights**: inputs and buttons 36 px on desktop and 44 px on touch; small 32 and 40; icon-only 32 and 44.

### 4. Fields

- **Text fields** (`Input`, `Select`, `InputGroup`) have a 1 px `--field-line` on the four sides, the lightest grey that reaches 3:1 (WCAG 1.4.11) on white, the drawer and the page grey. Disabled: no fill and a dashed line.
- **Hover** changes only the frame, to `--field-hover-border`. **Focus is a ring** around the whole field: the frame in `--ui` and a 3 px halo outside it (`--shadow-field-focus`). **Error** is the frame in `--neg`, which wins over hover and focus; with the focus, a solid 3 px halo in `--neg` (`--shadow-field-error-focus`), because a translucent one gave only 1.5:1 and the focus must stay at 3:1. They are shadows, so nothing moves; the focus of buttons and links speaks the same language.
- **The fill alternates** with what the field sits on: `--field-bg` is `--surface` on the page and on the drawer (which has the page's colour), and the soft fill `--field-soft` on a card, a dialog and a menu. Never only a border.

### 5. Buttons

- Buttons are monochrome. Variants and their use: [`docs/design/components.md`](../design/components.md#buttons).
- **Icon buttons**: on a screen with a mouse a secondary icon button has no border until hover or while its menu is open; on touch it always has it.
- **Hover has no colour** (the person, 2026-12-18, ticket 543): the secondary button, with its border and text in ink, fills with ink at 7 % and the quiet one at 10 %; the primary, danger and staff buttons keep their own hover, and the red of the danger outline is a colour with a meaning. **Pressing sinks** every enabled, not busy button a little (`translateY(1px) scale(.97)`, 80 ms); with reduced motion nothing moves.

### 6. Themes

- **The app and the backoffice** have light and dark, following the user's preference.
- **Marketing pages and a company's public page are light only** and do not follow the visitor's system; forced colours still work. Letting each company choose a theme for its public page is for later ([PRD #12](https://github.com/worKampo/workampo/issues/12)).

### 7. Marketing pages and their limits

- Marketing pages (the worKampo landing, pricing, the marketing site, and help or changelog pages that sell) have **free rein** with the logo palette (sky `#4AACDF`, green `#42843C`, orange `#F2760A`), illustration and graphic resources, without overdoing it. Limits: **one accent per section**, the primary button in ink, WCAG 2.2 AA (sky and orange never as text on a light background), and light pages (static HTML, no heavy media).
- **Not marketing pages**: sign in and create company (the product: monochrome with the logo) and a company's public page (its brand is the company's).

## Consequences

- Good: the look of the product reads in one place, and an older ADR cannot be read by mistake: the four are archived as `superseded by ADR-0105`.
- Good: one accent (ink) makes the main action obvious and keeps green, blue and red unambiguous as status colours; one visual language for the focus of fields, buttons and links.
- Good: fewer tokens for fields and one place for the focus mark; the same rules hold in light and dark.
- Bad: some shadcn components need adaptation (outline buttons, inverted toast and tooltip, bottom-sheet dialog on phone, sidebar active versus hover); `components.md` lists them.
- Neutral: the sources of truth stay `tokens.css` and [`docs/design/`](../design/README.md); the contrast measurements and the texts of the rules are there.
