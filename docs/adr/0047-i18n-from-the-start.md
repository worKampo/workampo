---
status: accepted
date: 2026-11-10
---

# ADR-0047: Internationalization from the start

## Context

The earlier policy (UI in Spanish, i18n deferred) is replaced. This decision supersedes it in the vision and in [ADR-0036](0036-language-and-glossary.md).

## Decision

All the interface, the emails and the public content are multilingual from day one. **`en` by default, `es` (es-ES) and `ca` (Catalan) from the start** (the person, 2026-11-22); adding a language does not require touching code. Where a text, email or provider has no Catalan, Spanish is used; English only when neither exists (the person, 2026-11-22).

- **Active language in the app**: user preference → the company's default language → `Accept-Language` → `en`. It is not in the app URL (it is a preference; URLs stay shareable).
- **Public pages** (marketing, help, changelog, legal): language in the path (`/`, `/es/`) with `hreflang` ([ADR-0031](archive/0031-ui-ux-designer.md)).
- **Company landings**: in the language each company chooses (one per landing in v1); the content is theirs.
- **Texts**: English keys in code, translation files in the repo; no user-visible text written in code. CI fails if a key is missing in any language. Agents propose translations and they are reviewed in the PR.
- **Formats**: dates, numbers and currency with `Intl`, never by hand.
- **Emails** (Brevo): one template per language, sent in the recipient's language.
- **Library**: undecided; candidates are Paraglide (compiled, typed, no runtime cost; serves Vite and Astro), Lingui and react-i18next. It is chosen and verified in the Discover step of "Access and first company".

## Consequences

See Decision.

## Updates

- 2026-11-23 (the person, ticket 135): the i18n library is decided in [ADR-0073](0073-frontend-stack-and-rate-limiting.md): i18next.
- 2026-11-28 (the person, issue 94): the SPA resolves the language in the browser, so where the order says `Accept-Language` it uses `navigator.languages`. Before sign-in an explicit choice is kept in the technical cookie `__Host-lang` (`Secure`, `Path=/`, no `Domain`, `SameSite=Lax`, 1 year; only a code of `LANGUAGES`, anything else counts as absent) and comes after the company default in the order; after sign-in the SPA copies it to the account with `PATCH /api/me` and deletes it. With a session the choice goes only to the account; after sign-out `/login` follows the browser again. The account preference cannot go back to "automatic" (no `null`).
- 2026-12-25 (the person, [ticket 435](https://github.com/worKampo/workampo/issues/435): «El del navegador»): worKampo's landing answers at `/` in the browser's language (`Accept-Language`, with the fallbacks above and `en` last), and each language has its fixed address: `/es/`, `/en/` and `/ca/`. The language select goes to those; `/` is the `x-default` of `hreflang`.
- 2026-12-25 (the person, [ticket 438](https://github.com/worKampo/workampo/issues/438): «El de mi cuenta»): in the Worker, `/docs` and `/docs/bo` follow the order above without the company's default, since the address names no company: the language of the account when the request has a valid session, then `__Host-lang`, then `Accept-Language`. A session that has ended or cannot be read never fails the page, it goes on to the next. The answer is `Cache-Control: private, no-cache`, so no shared cache keeps one person's language for another. The addresses with a language stay fixed and read nothing.
- 2026-12-30 (the person, [ticket 778](https://github.com/worKampo/workampo/issues/778): «Sí, créalos»): in the SPA, the language of the public page that led to the sign-in comes after `__Host-lang` and before the browser's. Every link of the web to the sign-in carries it (`/login?lang=es`; a value outside `LANGUAGES` is ignored). It is not a choice: it goes neither to the cookie nor to the account, only to the tab's `sessionStorage`, so it survives the way to Google and back, and it is forgotten once the account or a company says its own. The page of an invitation does not follow it.
