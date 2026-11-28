PRD #10 · Ticket #94 · Branch: feature/94-elegir-el-idioma-de-la-interfaz

## Seams and sharing

- **Providers**: none new. WorkOS keeps sending the code email in its own language (out of scope).
- **`packages/i18n`**: `LANGUAGE_NAMES = { en: 'English', es: 'Español', ca: 'Català' } satisfies Record<Language, string>` next to `LANGUAGES` in `src/index.ts` (U3; not translated, not in the locale JSON, so the size check does not see it as a translation). `isLanguage` in `resolve-language.ts` becomes an export: the one validator for the cookie, the API schema reuses `LANGUAGES`. New texts: `common.json` › `language.label` (es, en, ca, `_context`); `access.json` › `errors.invalid_request` (es, en, ca, `_context`), required by `index.test.ts` for the new error code.
- **`packages/domain`**: `access.invalid_request` added to `ACCESS_ERROR_CODES`. No new pure rule: the resolution order is one `??` chain in the web (below); a function for it would be bigger than the chain.
- **`packages/app-core`**:
  - `access/_api/session.api.ts`: `updateMe(client, { language })` → `client.api.me.$patch({ json })`.
  - New use-case hook folder `access/session/update-me/` (mirrors `apps/api/src/access/session/update-me/update-me.route.ts`): `useUpdateMe()` (mutation; `onSuccess` sets `ME_QUERY_KEY` with the answer, never `replaceSession`: same session) and a plain `saveMyLanguage({ client, queryClient }, language)` for the router guards, which run outside React (same pattern as `meQueryOptions`). Export `./access/session/update-me` in `package.json`.
  - `useVerifyCode`: `mutationFn` verifies, then `getMe(client)`, and `replaceSession` gets that full `me`. Why: `POST /api/sessions` answers `{ id, email }` only; without the refetch a person signing in with a saved language (E3, other browser) would see the browser language. Sign-in API code stays untouched (S2).
  - `replaceSession`'s parameter type widens to the `me` shape (`language` included).
- **`packages/ui`**:
  - `CardScreen` gets `header?: ReactNode`, rendered at the right of the logo in a `flex flex-wrap items-center justify-between gap-3` header (wraps at 200 % zoom). Not used by `SystemPage`.
  - `menu.tsx`: `MenuRadioGroup` (`DropdownMenu.Group` with a visible `DropdownMenu.Label` and `RadioGroup` labelled by it) and `MenuRadioItem` (`DropdownMenu.RadioItem` with `busy`, `lang` passed through, 16 px check in `ItemIndicator`), exported from `overlays.ts`. `MenuItem` and `MenuRadioItem` get `pointer-coarse:h-11` (U7).
  - `Select` unchanged: the header slot is a flex item, so it takes its intrinsic width; 36/44 px already come from `pointer-coarse:h-11`. Add a width option only if the browser shows it full-width.
- **`apps/web`** (pages carry no `className`, `_shared/` imports no domain):
  - `_shared/i18n/language-cookie.ts`: `readLanguageCookie(cookies = document.cookie): Language | undefined` (exact name `__Host-lang`, value through `isLanguage`, anything else is absent: R6), `writeLanguageCookie(language)` → `__Host-lang=<code>; Secure; Path=/; SameSite=Lax; Max-Age=31536000` (no `Domain`, no `HttpOnly`: R5, S6), `deleteLanguageCookie()` (same attributes, `Max-Age=0`). The string builder is pure and unit-tested.
  - `_shared/i18n/i18n.ts`: `initI18n(preferences)` keeps `browserLanguage = resolveLanguage(preferences)` and starts with `readLanguageCookie() ?? browserLanguage`; `i18next.on('languageChanged', (l) => { document.documentElement.lang = l })` covers every change (E6, no `dir`); `switchLanguage(language)` preloads the chain (`loadLanguages([language, ...fallbackLanguages(language)])`), checks that every namespace in use has a bundle for `language` and throws if not, then `changeLanguage` (so a failed load never half-switches: UI "Error al cargar"); `browserLanguage()` getter.
  - `access/language.ts` (top-level file of `access`, so `companies` may import it): `syncLanguage(context, { me, companyDefault? })`. If `me` and a valid cookie: `saveMyLanguage(cookie)` then `deleteLanguageCookie()` (S1, S2, R7); on failure keep the cookie (next guard retries) and go on. Then `switchLanguage(me?.language ?? companyDefault ?? readLanguageCookie() ?? browserLanguage())`, skipped when it equals the active one; a load failure keeps the current language.
  - Where it runs (re-resolution points): `loginRoute.beforeLoad` (no session: covers sign-out → `/login` in the browser language, R10), `homeRoute.beforeLoad` (after sign-in by code or Google: copy), the company picker and creation guards (U6 screens follow the preference, without a selector), and the **company loader** after the context arrives, with `companyDefault` (E4). The company route's `beforeLoad` does not sync, so navigating inside a company never flips to the browser language and back.
  - `access/sign-in/language-select.tsx` (shared by the login and code pages, one level above them): the `Select` with `aria-label` «Idioma», options from `LANGUAGES` with `LANGUAGE_NAMES` and `lang`, value `i18n.resolvedLanguage`, `aria-busy` while loading; latest-wins counter for quick arrow changes; on success writes the cookie; on failure reverts and returns the `role="alert"` `common:errors.unexpected` the page renders first in the card. Login and code pages pass it as `CardScreen header` and add `useDocumentTitle(t('login.title'|'code.title'))` (patterns.md already asks every page for a title; UI asks for `<title>` to switch).
  - `companies/workspace/company-shell/`: the account menu's «Idioma» group between two separators; selecting a new language preloads texts (`switchLanguage` split: preload first), then `useUpdateMe`, then switches; the item is busy, the menu stays open (`event.preventDefault()`), the error goes in the menu like sign-out's. With a session the cookie is **not** written: S1 («con sesión, los cambios van solo a la cuenta») wins over the UI line «Se escribe también la cookie (según S1)».

## Data model

- `DB_GLOBAL.users.language text NULL`, values `en | es | ca`, no default, no backfill; `NULL` = no choice. Drizzle: `language: text({ enum: ['en', 'es', 'ca'] })` like `company_profiles.default_language`. No index (read by primary key).
- Company default already exists: shard `company_profiles.default_language` (NOT NULL, CHECK). Read per tenant with `tenantId` from `c.var.company` (R8).

## API contracts

- `GET /api/me` (existing, `requireSession`): `{ id, email, name, language }`, `language: 'en'|'es'|'ca'|null`. `userRepo.findById` selects the four columns explicitly (R12).
- `PATCH /api/me` (new, `apps/api/src/access/session/update-me/update-me.{route,logic}.ts`, registered in `session.router.ts`): `requireSession` → `zValidator('json', z.strictObject({ language: z.enum(LANGUAGES) }), …)`; any failure (unknown field, `null`, `"fr"`, `"ES"`, wrong content type) → `AccessError('access.invalid_request')` 400 problem+json. `UPDATE users SET language, updated_at WHERE id = session.userId … RETURNING id, email, name, language`; no row → 401 `access.unauthenticated`. 200 `{ id, email, name, language }`. No logs. No POST/GET variant; no CORS headers (R4).
- `GET /api/t/:slug` (existing read-context, behind `requireSession` + `requireMember`): adds `defaultLanguage`, from `companyProfileRepo(env, shardId).findDefaultLanguage(tenantId)`. Same route, so `isolation.e2e.ts` already covers it; no new tenant route.
- Errors: `access.invalid_request` → 400 in `ACCESS_ERROR_STATUS`.

## Migrations

- One expand step, global: `packages/db/migrations/global.d1/0011_add_users_language.sql` through `pnpm db:migration:new --global add_users_language` (header `-- ticket: #94`, snapshot and journal included). Safe for the previous code (it names its columns) and for rollback.
- **Decided (question 1, the person, 2026-11-28)**: no CHECK on `users.language`. drizzle-kit turns a new `check()` on an existing SQLite table into a table rebuild (a contraction under ADR-0033), and the expand-only column check would need a hand-edited migration (ADR-0044). The API is the only writer and validates with the `LANGUAGES` zod list; the column is typed with the same enum.
- `pnpm db:lint-migrations` (named in R11 and ADR-0033) does not exist in `package.json`; R11 is verified by reading the generated SQL (one `ALTER TABLE … ADD`, no `__new_`).

## Flags

None. The selector ships visible.

## Analytics events

None.

## Security (Security table → tasks and tests)

| #   | Control                                                   | Task   | Test                                                                                                                                                                                     |
| --- | --------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | strict zod with `LANGUAGES`                               | T5, T2 | `update-me.int.test.ts`: the seven bad bodies + extra field → 400, row unchanged; `es` → 200 and `GET /api/me` has `es`                                                                  |
| R2  | id only from the session                                  | T5     | int: A's PATCH changes only A; body with `userId` → 400                                                                                                                                  |
| R3  | `requireSession` first                                    | T5     | int: no cookie, made-up token, signed-out session → 401, unchanged                                                                                                                       |
| R4  | JSON only, no CORS                                        | T5     | int: `text/plain`, form-urlencoded → 400; `Origin: https://evil.test` and `OPTIONS` → no `Access-Control-Allow-*`                                                                        |
| R5  | cookie attributes                                         | T8     | `language-cookie.test.ts` (string: `__Host-lang`, Secure, Path=/, SameSite=Lax, Max-Age=31536000, no Domain, no HttpOnly); `@id:access-94-1` checks it is the only new cookie            |
| R6  | one validating reader                                     | T8     | `language-cookie.test.ts`: `es`, `<script>`, `es;x`, `ES`, `../../x`, `es%0D%0A` → only `es`; `language-security.e2e.ts`: invalid cookie → browser language, no console errors, no PATCH |
| R7  | copy after sign-in to that session's account, then delete | T7, T8 | `home.route.test.tsx` (copy, delete, PATCH failure keeps the cookie); `@id:access-94-2` (A gets `es`, cookie gone, then B in the same browser keeps `null`)                              |
| R8  | default language only behind `requireMember`              | T5     | `read-context.int.test.ts`: two companies on one shard, each member sees its own; `isolation.e2e.ts` unchanged and passing                                                               |
| R9  | `resolveLanguage` hardening                               | T3     | `resolve-language.test.ts`: `es;q=abc`, `es;q=-1`, `es;q=1e9`, `../es`, 4000 entries (most may already pass: plain `it` then)                                                            |
| R10 | resolved in the browser; `me` dropped at sign-out         | T8     | `language-security.e2e.ts`: A (`es`) signs out → `/login` in the browser language; `_headers` untouched (`headers.test.ts`)                                                              |
| R11 | additive migration                                        | T2     | SQL reviewed: one `ALTER TABLE … ADD`, no rebuild                                                                                                                                        |
| R12 | exact keys, no logs                                       | T5     | int: `Object.keys` exactly `id, email, name, language` for GET and PATCH; `console` spy silent                                                                                           |
| R13 | no new limit                                              | —      | Verify review                                                                                                                                                                            |
| R14 | `size:L`                                                  | —      | `pnpm check:pr`                                                                                                                                                                          |

## Size budget

`scripts/build/web-size-budget.mjs` (gzip): `/login` 172 700 (now ~168 800), signed-in shell 135 200 (now ~135 114).

- **Entry chunk** (counts in both): cookie helpers ~150 B, i18n changes ~200 B, `access/language.ts` ~250 B, `updateMe` + `saveMyLanguage` ~120 B, guard calls ~80 B. ≈ +800 B.
- **Translations in both chains** (ca, es, en): `common.language.label` ~60 B, `access.errors.invalid_request` ~200 B. ≈ +260 B.
- **Login chunk only**: language select, `LANGUAGE_NAMES`, header slot, `Select` if not already shared ≈ +400 B.
- **Company shell chunk** (lazy, outside the budget): menu radio items and the language group.

Estimate: `/login` ≈ 170 300 (fits); signed-in shell ≈ 136 200. **Decided (question 2, the person, 2026-11-28)**: the signed-in shell budget went to 136 500 (d2e37b5) and then to 136 800 (dc7e6ee), each in a commit of its own that says why (the language resolution at start cannot be lazy).

## Risks

- **jsdom and `__Host-` cookies**: tough-cookie silently drops a `__Host-` cookie on `http://`. Route tests that read or write it run on an https URL, `// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}` (Vitest 5 reads `jsdom.url`; a top-level `url` is ignored and the page stays on `http://localhost:3000`), and delete the cookie in `afterEach` (the jar lives for the whole file); otherwise the tests pass for the wrong reason.
- **Tests that pass for the wrong reason**: route files start with `initI18n(['es-ES'])`, so `es` from a cookie, the account or a company default needs another browser language in that describe; `94-5` and `94-6` already pass today unless they check the select and a change after start; `en` is loaded as the fallback of `es`, so busy and load-failure tests from `es` must target `ca`.
- **E2e state**: the e2e database outlives a run; language scenarios use only `newEmail()` accounts. The shared sign-in helpers click «Continuar» and `e2e/support/` counts as code, so English sign-ins are local steps of `language.e2e.ts`.
- **Existing exact-shape tests** (`@id:companies-90-8`, the read-context body) break when the fields are added: T6 updates them.
- **Malformed JSON** on `PATCH /api/me` is answered by `apiOnError` as `api.malformed_json` 400 before the validator hook; every other bad body is `access.invalid_request`.
- **Existing route tests** call `initI18n(['es-ES'])` while jsdom's `navigator.languages` is `en-US`: the sync uses `browserLanguage()` stored by `initI18n`, never `navigator` directly, so they stay Spanish.
- **Existing e2e**: every scenario creates companies with `defaultLanguage: 'es'` and `locale: 'es-ES'`, so E4 changes nothing for them; the seed's company 201 (Northwind) is `es` and 204 (Clínica Norte) `en` since fb9ec9b (local verify only). Run the whole `pnpm e2e` once at the end.
- **Flash on first paint**: a signed-in person whose preference differs from the browser sees the route loader in the browser language while the guard switches; the screen itself renders already switched (guards await `switchLanguage`).
- **i18next half-switch**: `changeLanguage` with a failed load still switches; `switchLanguage` preloads and checks bundles first.
- **Copy race**: two tabs after sign-in may both PATCH the same value; idempotent.
- **`focusLast` in `MenuContent`** selects `[role="menuitem"]` only; «Cerrar sesión» stays last, so ArrowUp still lands on it.
- **Catalan** `language.label` and `errors.invalid_request` need native review (as every `ca` text).

## Docs (same PR)

- `docs/domains/access.md`: new `@wip(#94) Rule: Elijo el idioma de la interfaz y la app lo recuerda` with E1–E6 → `@id:access-94-1..6` (`pnpm specs:ids`).
- `docs/design/patterns.md` › App shell › User menu (header, separator, «Idioma» group, separator, sign out), › Navigation › My account (language now in the user menu until My account), › Public pages and auth (selector at the right of the Card screen header, behaviour on change and on error).
- `docs/design/components.md` › Popover and menu (`MenuRadioGroup`, `MenuRadioItem`, 44 px items on touch) and › Card screen (header slot).
- `docs/design/content.md` › Internationalisation: one line, language names are endonyms in a constant next to `LANGUAGES`, never translated (U3).
- ADR-0047 › Updates: before sign-in the explicit choice is kept in the technical cookie `__Host-lang` (1 year) and copied to the account at sign-in; the SPA resolves with `navigator.languages` where the ADR says `Accept-Language`. ADR-0027 › Updates: `__Host-lang` is a personalisation cookie chosen by the person, pending the lawyer and the cookie policy of PRD #15 (S6).
