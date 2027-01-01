# Code conventions

How code is written, by layer. Why: [ADR-0098](../adr/0098-code-conventions-and-api.md) (also [ADR-0054](../adr/0054-roles-and-permissions.md), [ADR-0057](../adr/0057-ready-for-a-mobile-app.md)). Checked by the CI: [`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs) (boundaries, cycles, purity) [`biome.json`](../../biome.json) (format, lint, no `export default`) and [`scripts/conventions/`](../../scripts/conventions/conventions.mjs) (the rules that are not imports: `src/` layout, piece folders, file length, one component per `.tsx` and private components, routers that only list, `c.env` reads, database bindings, provider hosts, handwritten texts, arbitrary values, page classes, export patterns and re-exports, a module's exports being its layer gates that only re-export and no module importing its own package, page hooks kept out of `app/use-cases` by mirroring the API's use cases, `.repo.ts` only in `_repo/` and `.api.ts` only in `_api/`, no HTML tags or comments removed with a regular expression). Do not restate those rules in code review.

## A new rule

When the person states a preference about generated code or texts, it becomes a rule of the whole project (the person, 2026-11-22): fix the code at hand, write the rule where it belongs with "(the person, <date>)" ([ADR-0098](../adr/0098-code-conventions-and-api.md) and this file for code, [content](../design/content.md) for texts, a new ADR for a new decision), add an automated check when one can catch it, and check the existing code against it.

## Layout

- Inside each package's and app's `src/` there are only `_shared/` and one folder per domain (same names as [`modules/_core/docs/`](../../modules/_core/docs/README.md); per family in `packages/ui`), so the tree reads the same however many domains there are (the person, 2026-11-23). No technical-layer folders (`controllers/`, `services/`).
- The same domain and feature folders everywhere, with identical feature names in every package and app (the person, 2026-11-22). A domain holds its use cases, `errors.ts` and, in `server/use-cases` and `app/use-cases`, its layer folder. The use case is the unit, in business language (`verify-code`, `invite-member`); the endpoint is the technical term for the HTTP route its `.route.ts` exposes (the person, 2026-11-24).
- A folder starts with `_` only for a layer the whole domain shares: `_repo/` (the API's repos), `_api/` (the client's `hc` calls and `query-keys.ts`), and `_shared/` across domains; without the `_`, `repo/` would read as one more feature beside `creation/`. What belongs to one use case or one page lives in its folder, labelled by its suffix (`new-company.page.tsx`, `new-company.hook.ts`, `new-company-form.tsx`); never a folder per type such as `_hook/` or `_form/`. A hook the whole domain uses sits at the domain's root (`me.hook.ts`) (the person, 2026-11-25).
- `_shared/` holds code no single domain owns: technical capabilities such as `rate-limit/` and `tenancy/`, logic only, and `_shared/_repo/`, the module's `_repo/`, with the repos of the tables no domain owns (`rate-limit-counter.d1.repo.ts`, `shard.d1.repo.ts`); every `.repo.ts` is in `<domain>/_repo/` or `_shared/_repo/`, with no exception ([ADR-0098](../adr/0098-code-conventions-and-api.md), the person, 2026-12-09). `tenancy/` reads the `core_shard` row through `_shared/_repo/shard.d1.repo.ts` and gives the company shard client. It imports no domain.
- The technical platform of the server lives in `packages/server` (`@workampo/server`), which imports no module ([ADR-0098](../adr/0098-code-conventions-and-api.md), the person, 2026-12-09): `crypto/` (with `uuid`), `http/` (with `client-version/`, `list-query`, `cursor-query`, `request-origin` and `cloudflare-request-origin`), `env/`, `error-tracking/`, `testing/` and the D1 clients and the lists' SQL (`d1-list-sql`) in `db/`. `createApp({ parseEnv, routes, pages })` takes the module's parts and `apps/api` composes them; the environment is the platform's plus each module's; what the Worker and its clients agree on (the `api.*` codes, `ERROR_REFERENCE`, the client version, the [list contract](#list-contract)) lives in `packages/protocol` (`@workampo/protocol`). The identity providers are part of how a person gets in, not platform: they live in `use-cases/access/identity/`, at the domain level. "No technical-layer folders" does not apply to `packages/server`, whose folders are technical capabilities by nature.
- Pure core, with no I/O and shared by the API, the web and the mobile app, goes in `modules/_core/src/domain/<domain>/`: Zod schemas, rules, permissions (`can`), error codes and values (`Email`, `Slug`, `Money`). A module's code lives in `src/` by where it runs (ADR-0097, the person, 2026-12-02): `domain/` and `i18n/` serve every layer; `server/` runs only in the Worker (`use-cases/` with routes, logic and repos, `db/` with the schema); `app/` runs only in the clients (`use-cases/` with what every app shares, `web/` with pages and their page hooks; later `bo/` and `mobile/`). A use case runs in `server/use-cases/<domain>/<feature>/<use-case>/`; `app/use-cases/` holds its client side under the same path: hook, form and call. `domain/` imports no layer; `i18n/` imports neither `server/` nor `app/`; `server/` never imports `app/`; `app/` imports from `server/` only the contract's types; `app/use-cases/` imports no app. `_shared/` means the same in every layer: what the domains of that layer share. The apps only mount the modules.
- A module declares its id in `module.ts` at its root, as plain data the API and the web both read ([ADR-0097](../adr/0097-modules-code-and-seams.md)). Its part of the company menu is `src/app/web/menu.tsx`, a `MenuSection` with its entries; `apps/web` mounts every module's section, in order, through the router context, and the shell writes no entry of its own (the person, 2026-12-03).
- A domain imports only the top-level files of another domain, never its internals; in `packages/`, a piece's own file and the domain's `_shared/` count as top level too (ADR-0106).
- Internal packages by name (`@workampo/…`); no barrel files that re-export everything; no cycles.
- **One folder per piece** ([ADR-0106](../adr/0106-one-folder-per-piece.md), the person, 2026-12-22: «no quiero que en algunos lugares este por carpetas y en otros no»), in all the code: `packages/*/src`, `modules/*/src`, `apps/*/src`, `scripts/` and the acceptance e2e (the loose e2e of `apps/*/e2e` stay as they are). Below the roots and the domains, whose layout is the one above:
  1. A piece is a component, hook or use case with its own tests (in `scripts/`, a command or a check with its tests; in the e2e, a feature with its scenarios). Each piece has its folder, with its name; never several pieces in one folder. A group folder (`forms/`, `editing/`) holds only piece folders and `_shared/`, plus the family's entry file at its root, named after it (`forms.ts`, `forms-icons.tsx`).
  2. A subcomponent only its piece uses lives in that piece's folder: a loose file when it is one file, its own subfolder when it has two or more (its test, its parts). The same rule further down.
  3. Never a folder for a single file. A file with no test of its own is a part of who uses it: in that one's folder when one uses it, in the `_shared/` of their common parent when several do. In `scripts/` and the e2e a lone command or scenario sits loose in its group folder. A use case of `app/use-cases/` mirrors its folder in `server/use-cases/` even with one file.
  4. Inside a piece's folder every file starts with the piece's name: `drawer.tsx`, `drawer.head.tsx`, `drawer.closing.test.tsx`. No `-parts` folders, no tests loose outside their piece.
  5. A piece's folder with more than 12 code files, tests included, is split into two pieces, not into subfolders.
  6. `pnpm check:repo` checks rules 1, 3, 4 and 5 ([`scripts/conventions/piece-folders/`](../../scripts/conventions/piece-folders/piece-folders.mjs)); rule 2 is reviewed, since a kind suffix (`verify-code.hook.ts`) and a part (`drawer.head.tsx`) look alike. `_repo/`, `_api/` and `schema/` keep their own rules (ADR-0106 §3). Zones not yet reorganized are listed in `piece-folders.pending.json`, which only shrinks.

  ```
  editing/
    _shared/      self-saving.tsx, planned.test-support.ts
    auto-field/   auto-field.tsx, auto-field.guard.ts, auto-field.slot.tsx + its tests
    auto-pick/    auto-pick.tsx, auto-pick.date.tsx, auto-pick.select.tsx + its tests
      auto-checks/  auto-checks.tsx + its test
    save-bar/     save-bar.tsx + 2 tests
  ```

- The root of a package or app holds only configuration, generated files and the folders an external tool reads as they are (`migrations/`, `seed/`, `backfills/`, `public/`, `e2e/`, `test/` setup) (the person, 2026-11-22). Everything our code imports, code or data such as translations and styles, lives in `src/`. Written exceptions (the person, 2026-11-24): `packages/ui/src/styles/`, the tokens and CSS every family uses; `packages/i18n/src/`, a one-purpose package whose "domains" are the JSON files of `locales/`, so its few modules sit at the root of `src/`; and `packages/protocol/src/`, a one-purpose package of the same kind, with what the Worker and its clients agree on at the root of `src/` (ADR-0098, point 3); and `apps/marketing/src/` (ticket 435), whose folders are the pages of worKampo's web and Astro's `pages/`. `packages/db` keeps `schema/` at its root, a folder drizzle-kit reads; one schema per engine, the engine in the name ([ADR-0077](../adr/0077-database-engines-behind-the-repos.md)).
- The root of `src/` also holds the files that gather every domain, because `_shared/` may not import domains: `modules/_core/src/app/web/route-tree.ts` (the person, 2026-11-22), `modules/_core/src/app/web/menu.tsx` with the module's menu section (the person, 2026-12-03), `apps/api/src/index.ts`, `modules/_core/src/server/use-cases/contract.ts`, `modules/_core/src/server/use-cases/env.ts` with the core's environment, composed with the platform's (ADR-0098, point 3), and `modules/_core/src/domain/errors.ts` with the union of every domain's error codes (the person, 2026-11-23). Beside each, its tests, split by part when long (`index.routes.int.test.ts`), and at most one support file (`index.test-support.ts`).

One example per kind of file, with the domain `access` and its features `sign-in` and `session`; tests sit beside their file:

```
modules/_core/src/domain/                 pure core: no Hono, Drizzle, React, fetch or apps/
  errors.ts                          union of every domain's error codes
  _shared/identity.ts                types several domains share (the identity seam)
  access/errors.ts                   what the whole domain shares (errors, types, values)
  access/sign-in/email.ts            a pure rule or value of a feature, email.test.ts beside it

modules/_core/src/app/use-cases/                what the web and the mobile app share; no DOM, no router
  _shared/api-client.ts              the hc client; api-client-context.ts and api-error.ts beside it, testing/ for test helpers
  access/_api/sign-in.api.ts         the hc calls of a resource
  access/_api/query-keys.ts          every query key of the domain
  access/me.hook.ts                  a hook the whole domain uses
  access/sign-in/verify-code/        mirrors the API's use case
    verify-code.hook.ts              use-case hook: one call, its keys and invalidation
    verify-code.form.ts              its form schema

packages/ui/src/                     per component family, mirroring the headings of components.md
  _shared/cx.ts                      what the families use inside
  styles/tokens.css                  tokens and CSS (written exception)
  forms/forms.ts                     the family's entry, @workampo/ui/forms
  forms/input.tsx                    a component, input.test.tsx beside it

modules/_core/src/i18n/                  the core's texts
  load-namespace.ts                  loads a namespace's file, beside the files
  locales/<lang>/access.json         texts grouped by screen, plus `errors`
  locales/_context/access.json       context for translators

modules/_core/src/server/db/schema/global.d1.ts  the core's tables, one schema per engine
  global-memberships.d1.ts           a part split from it when it passes 200 lines

packages/db/                         drizzle-kit's folders at the root: each database's history
  migrations/global.d1/0007_create_invitation.sql
  seed/global/0001-access.sql

apps/api/src/index.ts                the Worker: createApp() with the core's parts, /health and the cron

packages/server/src/                 the server platform, by technical capability; imports no module
  http/create-app.ts                 the platform's middleware, then a module's pages and routes
  http/problem-json.ts               errors to problem+json, in one place
  env/env.ts                         the platform's variables; each module parses its own

modules/_core/src/server/use-cases/
  contract.ts                        the core's routes (coreApi) and AppType
  env.ts                             the core's environment and its AppEnv
  _shared/tenancy/resolve-tenant.ts  code no domain owns
  _shared/_repo/rate-limit-counter.d1.repo.ts   a table no domain owns, in the module's _repo/
  access/access.router.ts            lists the features
  access/errors.ts                   the domain's error class and statuses
  access/require-session.middleware.ts   what other domains use
  access/_repo/user.d1.repo.ts       one repo per table
  access/identity/workos-provider.ts   the domain's provider adapter, with its fake
  access/sign-in/
    sign-in.router.ts                lists its use cases' routes
    complete-sign-in.logic.ts        logic its use cases share
    google-state.cookie.ts           an HTTP helper of the feature
    start-code/
      start-code.route.ts            entry: POST /sign-in-codes
      start-code.logic.ts            logic
      start-code.int.test.ts         the use case's test

apps/web/src/main.tsx                entry

modules/_core/src/app/web/
  route-tree.ts                      gathers the domains' routes
  menu.tsx                           the module's menu section: the domains' entries
  _shared/account-menu/account-menu.tsx    knows the app, not a domain
  access/access.route.ts             gathers its features' routes
  access/sign-in/
    sign-in.route.ts                 URLs of the feature
    code/
      code.page.tsx                  the root of /login/code
      code.code-form.tsx             a piece of that page
      code.hook.ts                   page hook (useCodePage)

modules/_core/src/app/mobile/access/ when the app arrives: the same folders, <page>.screen.tsx, its own page hooks, the hooks of `app/use-cases`
```

### API routing (the person, 2026-11-23)

`index.ts` → `<domain>/<domain>.router.ts` → `<feature>/<feature>.router.ts` → `<use-case>/<use-case>.route.ts`. The routers only list (the person, 2026-11-24).

Entry, logic and data are apart at a glance; the role goes after a dot, as in `.test.ts` (the person, 2026-11-24):

- **Entry** `<use-case>.route.ts`: a Hono sub-app with the one endpoint the use case exposes; a flow that needs two endpoints is two use cases (`google-start`, `google-callback`). It validates, calls its logic and answers; it never touches a repo (dependency-cruiser).
- **Logic** `<use-case>.logic.ts`: every use case has one, however short. It orchestrates the domain rules, the providers and the repos, and knows no Hono (dependency-cruiser). Logic several use cases of a feature share sits at the feature's root (`complete-sign-in.logic.ts`).
- **Data** `<table>.<provider>.repo.ts`, one per table, all in `<domain>/_repo/`: only Drizzle, no rules; the only files that touch the database (dependency-cruiser). A repo may also hold an atomic write across the domain's tables (`sign-in.d1.repo.ts`). A domain reads only its own tables: another domain asks its logic.
- Inside a use case's folder every file carries the use case's name (`verify-code.route.ts`, `verify-code.logic.ts`, `verify-code.int.test.ts`). HTTP helpers of a feature also say their role: `session.cookie.ts`, `require-session.middleware.ts`.

### API URLs and contracts (ADR-0098)

Why and the guides behind each rule: [ADR-0098](../adr/0098-code-conventions-and-api.md). "Check" is tested over `app.routes` in `apps/api/src/index.routes.int.test.ts`: the paths and methods, and each route's answer without a session, from a non-member and without `Idempotency-Key`; the statuses of the domain errors, in `apps/api/src/index.errors.int.test.ts`; "review" is in [review](review.md).

| Topic | Rule | Example | Checked by |
|---|---|---|---|
| Company space | Only `/api/t/:slug/…`, behind session and membership | `GET /api/t/:slug/members` | check |
| Outside a company | `/api/<plural>`; never `/api/companies/:x/…` on the app Worker | `POST /api/companies` | check |
| Segments | kebab-case nouns, plural collections; path params `:id`, `:<x>Id`; query params camelCase like the JSON fields | `/units/:unitId/…?pageSize=50` | check (path), review (query) |
| Depth | At most two ids after the tenant; a child of two parents is flat with a query filter | `/accesses?memberId=` | check (depth), review |
| Singletons and aliases | No id: GET and PATCH, PUT for a binary one; an alias (`me` my item, `current` my session) takes the methods of its item | `/api/me`, `DELETE /t/:slug/members/me` | review |
| Short code (`altKey`) | A record with an address of its own has a short code besides its `id` ([ADR-0098](../adr/0098-code-conventions-and-api.md) Update 2026-12-19). Only the GET of one record accepts either (`GET …/<id>` or `GET …/<altKey>`; they cannot be mistaken for each other) and its response carries both; every other route, relation, event and log goes by `id`, and the `id` is never shown in the interface | `GET /api/t/:slug/people/BKR-4827` | review |
| Actions | A state change with its own rule, permission, log or conflict is `POST …/:id/<verb>`, the last segment only | `POST /t/:slug/units/:id/move` | check (last segment), review |
| Methods | GET, POST, PATCH (merge), DELETE; PUT only for a binary singleton | `PUT /t/:slug/logo` | check |
| Create | 201 with the resource; `Idempotency-Key` (UUID) required | `POST /api/companies` | check (key), review |
| Not yours, not allowed | 404 with the same body for what you cannot see; 403 `<domain>.forbidden` for what you see but may not do | another company → 404 | check (tenant routes), review |
| Invalid, conflict, limit | 400 `<domain>.<reason>` with optional `errors[{pointer, code}]`; 409 for state, last owner or stale `version`; 422 only for a reused key with another body; 429 with `Retry-After` | `companies.slug_taken` | check (status map), review |
| Errors | Every `/api` 4xx and 5xx is problem+json with `type`, `title`, `status`, `code`; an unexpected error is 500 `api.unexpected` with no detail | — | check (the routes' 400, 401, 404 and the 500 of `apiOnError`) |
| Bodies | JSON objects, camelCase, every field present (`null`, `[]`); built field by field; strict requests | `{ "logoUrl": null }` | review |
| Types | UUIDv7 ids; `…At` ISO UTC; `…On` `YYYY-MM-DD`; `amountCents` and `currency`; snake_case enums | `createdAt` | review |
| Lists | The [list contract](#list-contract): `page` (from 1), `pageSize` (50, at most 100), `q`, `sort=field` or `sort=-field`, `f.<group>=v1,v2` → `{ items, total, counts }`, the same names in the web's URL and the API; only the repo turns pages into `offset`; a very large table may take a cursor (`pageSize` and `cursor` in the web's URL and the API, sorted by immutable fields) → `{ items, nextCursor }` by an ADR Update | API `GET /api/t/:slug/members?page=2&pageSize=50&sort=name&f.role=admin`; web `/c/:slug/members?page=2&f.role=admin` | review |
| Edits | PATCH with the `version` its GET brought, and it answers the next one; a mismatch is 409 `<domain>.stale_version`; without it, the last write wins; only `version`, or a field it does not know, is 400 | `PATCH /api/t/:slug/units/:id` `{ name, version }` | review |
| Bulk and long work | `{ items }` up to 50, all or nothing; long work 202 with `Location: …/jobs/:id` | `POST /t/:slug/invitations` | review |
| Headers | `Cache-Control: no-store`, `nosniff`; the request id is `cf-ray`; no personal data in logs | — | check (headers), review (logs) |
| Evolution | Only add; deprecate with `Deprecation` and `Sunset`; no version in the URL | — | review |

<a id="list-contract"></a>
#### List contract (ticket 394)

Every numbered list of the API follows one contract ([ADR-0098](../adr/0098-code-conventions-and-api.md) point 9 and its Update of 2026-12-18; [Lists](../design/patterns.md#lists) for the screen).

- **One place for the defaults.** The generic ones (page 1, 50 rows, at most 100, the longest search) and the code that reads, resolves and writes a list's query live in `@workampo/protocol/list-query`, which the server and the clients import. Each list declares its own with `defineList` next to its domain, in `modules/<module>/src/domain/` (`myCompaniesList` in `companies/selection/my-companies-list.ts`): its sortable columns, its default order, whether it searches and its filter groups, each with its options and, for a group of one choice, its default.
- **The route** validates the query with `listQuerySchema(<list>)` from `@workampo/server/http/list-query` and answers 400 `<domain>.invalid_request` to what the list does not know: a sort column or a filter group it does not declare, a value outside a group's options, two values in a group of one choice, `q` on a list without search or over 100 characters, a key of the contract given twice. A key outside the contract (`?userId=`) is ignored.
- **The repo** orders with `listOrderBy` and searches with `listSearch` from `@workampo/server/db/d1-list-sql`: empty values last in both directions, a state column in its states' order, `id` ascending to break ties; `sort` empty or absent is the list's default order. It answers `total` with the filters and the search, and `counts` per group and option over every row the person may see in that list, without filters or search (one `GROUP BY` per group, shaped by `listCounts`). Every list has an index for its default order and its filters.
- **A list by cursor** (one with its ADR-0098 Update; the company history is the first) declares its columns and filters with `defineList` too. Its route validates with `cursorQuerySchema(<list>)` from `@workampo/server/http/cursor-query`, which also refuses `page` and a malformed cursor, and answers `CursorPage` (`{ items, nextCursor }`) with `encodeCursor` of the last row and of the start of the period, which must not move between pages, or null when none is left. Its repo reads one row more than the page to know that, starts right after the cursor with `(created_at, id)`, and names its index with `INDEXED BY`, with a test of the plan.
- **The client** keeps the screen's query without the defaults and sends the API the resolved values (`resolveListQuery`, then `listQueryParams`: `page=1&pageSize=50&sort=name`), so each request says what it asks for and the TanStack Query key, built from the resolved query, is stable.

### Web routing (the person, 2026-11-22)

`main.tsx` → `_shared/providers/app-providers.tsx` → `_shared/router/` → `route-tree.ts` → `<domain>/<domain>.route.ts` → `<feature>/<feature>.route.ts` → pages.

1. A feature's route file declares its URLs, validates search params and points to its pages with a lazy `import()`; nothing visual. The domain's route file only gathers its features' routes; `route-tree.ts` gathers the domains.
2. A paged list keeps its query (`page`, `pageSize`, `q`, `sort`, `f.<group>`) in its search params without the defaults, validated by the route, and sends the API the values resolved with its list's defaults, under the same names ([list contract](#list-contract); ADR-0098, the person, 2026-11-25 and 2026-12-12).
3. A page is imported only by its own feature's route file, always lazily; nothing else imports it (it would land in the importer's chunk), and a page does not know its URL. dependency-cruiser enforces it.

### Pages, hooks and data in the clients (the person, 2026-11-24)

The web and the mobile app mirror the API: the view, its logic and the data are apart at a glance.

- **Page**: the root of a URL is `<page>.page.tsx` in the web and `<page>.screen.tsx` in the mobile app, in a folder with the page's name; only UI and what belongs to its platform (focus, keyboard, `<Navigate>`). Its pieces are components in the same folder, named after it (`code.code-form.tsx`), or in a folder of the page (`_shared/`, a piece's own); if several pages of the feature use one it moves to the feature's `_shared/`, across domains to `_shared/components/`, and generic ones to `packages/ui` (dependency-cruiser keeps a page's pieces in its folder).
- **Page hook** `<page>/<page>.hook.ts` in the app, beside its page (`modules/_core/src/app/web/access/sign-in/code/code.hook.ts`, `useCodePage`): combines use-case hooks, the form and the page's rules (what resets, which message shows, when it is done), and returns i18n keys, not texts. It may use the router and the DOM. Only when the page has logic of its own. It moves to `modules/_core/src/app/use-cases` only when a second app uses it almost as it is, like a component's promotion (the person, 2026-11-25).
- **Use-case hook** `<use-case>/<use-case>.hook.ts` in `modules/_core/src/app/use-cases`, mirroring the API's use case (`verify-code/verify-code.hook.ts`): wraps one call (query or mutation, keys, invalidation), with its `queryOptions` if the router needs them; it never knows a page, the router or the DOM (dependency-cruiser). Its form schema beside it: `<use-case>.form.ts`.
- **Data** `<domain>/_api/<resource>.api.ts`: the `hc` calls, and `query-keys.ts` beside them. Only these files and the client's own module use `hc`; the apps never import `hono` (dependency-cruiser).
- **Effects** (the person, 2026-12-23): `useEffect` only synchronises with something outside React (the browser, a timer, the focus, a subscription), and cleans up what it opens. A value that comes from another is computed while rendering, with no state nor effect; what happens because the person did something goes in that event's handler; data is fetched with TanStack Query. An exception carries a comment with its why. Existing effects change only when their file is touched for another reason.
3. Moving between screens goes through typed URLs (`navigate({ to: '/login/code' })`, `<Link to>`), never by importing another screen.
4. Data never passes between screens by import: through the query cache of `app/use-cases` or the URL; router history state only for values that must stay out of the URL, such as the sign-in email.
5. A feature may use a component of another feature of its domain (home uses session's sign-out button); across domains it may not (dependency-cruiser), and the component is promoted to `_shared/components/` or `packages/ui`.

## Names

A file is not named only by its kind when that name repeats in other folders: `sign-in.api.ts`, `me.hook.ts`, `sign-in.router.ts`, not `api.ts`, `hook.ts`, `router.ts` (the person, 2026-11-22). Exception: `errors.ts` at the root of a domain keeps one fixed name in every domain, and so does `query-keys.ts` in each domain's `_api/` in `modules/_core/src/app/use-cases`: every TanStack Query key of the domain lives there, and hooks import keys from it, never from another hook (the person, 2026-11-22).

- The suffix after the dot says the type of what is inside, always in the singular, not how many: `.page`, `.screen`, `.hook`, `.api`, `.form`, `.route`, `.router`, `.logic`, `.repo`, `.cookie`, `.middleware`, `.contract`, `.test` (the person, 2026-11-24).
- A file that uses a provider names it, even when it is the only one: services, engines and infrastructure we could change (database, identity, email, payments, error tracking, analytics, storage, Cloudflare's own APIs), not the base frameworks used directly (Hono, React, TanStack, Drizzle, Zod, i18next). `user.d1.repo.ts`, `cloudflare-request-origin.ts`, `sentry-error-tracking.ts`; dependency-cruiser checks it for D1 (the person, 2026-11-24).

- No barrel `index` files: a package's entries are only those declared in its `exports`. A package exports only what other packages and apps may use; forms and use-case hooks are exported once an app uses them (the person, 2026-11-25); `*.api.ts` and test helpers stay unexported (the person, 2026-11-22): a test in an app keeps its own helpers, as `apps/api/test/api-requests.ts` does (the person, 2026-12-02). A module exports one gate per layer, never one entry per file nor one per domain: `./domain`, `./server`, `./server/testing`, `./app/use-cases` and `./app/web` (`@workampo/core/server`), each key the path under `src/` of its gate file (`src/server.ts`), which only re-exports a list of names written by hand, never `export *`, and defines nothing (the person, 2026-12-10; ticket 256). No file of the module imports its own gates; inside the module the layers import each other through its `#` aliases (`#domain/…`, `#i18n/…`, `#server/…`, `#app/…`), never through its own package name; an alias names a `.ts` file, so a `.tsx` is imported only within its own layer, or by its layer's gate, by relative path (the person, 2026-12-02). `@workampo/core/server/testing` holds what only tests use, such as the fake provider's fixed data for the Worker test in `apps/api`; dependency-cruiser keeps it out of production code. Every entry is named in `exports`, never a `"./*"` pattern; the only re-exporting files are the entry of each `packages/ui` family (`forms.ts`, `actions.ts`…) (the person, 2026-11-23) and a module's gates.
- Seeds are numbered like migrations: `NNNN-<domain>.sql`, four digits, in the folder of their database: `packages/db/seed/global/` for `DB_GLOBAL` and `packages/db/seed/shard/` for a shard, never in the root of `seed/` (the person, 2026-11-22; note 561).
- Test files (the person, 2026-11-22): a unit test is `<source>.test.ts`; a feature's HTTP test `<feature>.router.int.test.ts`, or `<spec-topic>.int.test.ts` when it covers a rule of the living spec; a use case's test `<use-case>.int.test.ts` in its folder (the person, 2026-11-23); acceptance scenarios always in `e2e/acceptance/<app>/<topic>.e2e.ts` of the module they cover, `modules/<id>/e2e/acceptance/<app>/`, and a module's other E2E in `modules/<id>/e2e/<app>/` (the person, 2026-12-09, ticket 237); they go with what they cover: journeys through the pages under `web/`, server behaviour (cookies, limits, linking) under `api/`; the apps keep the isolation suite and their system suites (`apps/api/e2e/health.e2e.ts` as infrastructure, `apps/web/e2e/`); both apps' suites start the same API Worker, which serves the web (the person, 2026-11-24; [testing](../procedures/testing.md#where-they-go)).
- The brand "worKampo" is not translated (the person, 2026-11-22).

| What | Rule | Example |
|---|---|---|
| Files, folders | `kebab-case` (only exception: `_shared/`) | `invite-member/invite-member.logic.ts` |
| Tests | same name + `.test.ts`; integration `.int.test.ts` | `session.router.int.test.ts` |
| Components | `PascalCase`, file in kebab | `MemberDrawer` in `member-drawer.tsx` |
| Hooks | `use` + camelCase | `useMembers` |
| Functions, variables | `camelCase`; verb for actions | `inviteMember()` |
| Booleans | Data, API and functions: `is` / `has` / `can`. Props and state of the interface: an adjective or participle is enough, as in HTML. Never a bare noun (`hasTitle`, not `title`), a negative or an abbreviation (the person, 2026-12-23) | `isOwner`, `canInvite`; `open`, `busy` |
| Types | `PascalCase`, no `I` prefix | `InviteMemberInput` |
| Zod schemas | camelCase + `Schema`; infer the type | `inviteMemberSchema` |
| Constants | `UPPER_SNAKE_CASE` | `INVITATION_TTL_DAYS` |
| Exports | named only | `export function …` |
| Internal packages | `@workampo/…` | `@workampo/db` |
| Tables, columns | `snake_case`; tables in the singular ([Tables](#tables)) | `core_invitation`, `expires_at` |
| Migrations | number + verb + object | `0007_create_invitation.sql` |
| API routes | plural, kebab-case ([API URLs and contracts](#api-urls-and-contracts-adr-0098)) | `POST /api/t/:slug/invitations/:id/resend` |
| Error codes | `domain.reason` | `companies.invitation_expired` |
| Permission keys | `<module>.<resource>.<verb>`, immutable once stored ([ADR-0072](../adr/0072-organization-units-and-scoped-roles.md) Update 2026-12-01) | `core.members.invite` |
| Backfills | `<date>-<table>-<change>` in `packages/db/backfills/`, kebab-case ([backfills](../procedures/backfills.md)) | `2027-01-15-member-email-normalized.mjs` |
| i18n keys | `domain.screen.element` | `companies.members.invite_button` |
| Analytics events | `object_action` | `member_invited` |
| Env vars, bindings | `UPPER_SNAKE_CASE` | `DB_GLOBAL` |

Use one name end to end: living-spec rule (`@id:companies-15-1`) → use case → test citing the `@id` → error code → i18n key.

## Errors

- One error class per domain, with its code: `AccessError(code)` in `modules/_core/src/server/use-cases/access/errors.ts`, which also holds each code's HTTP status (the person, 2026-11-22).
- Adapters throw neutral errors of their capability (`InvalidCodeError`, never an `access.*` code); the use case translates them into the domain's error (the person, 2026-11-22).
- The union of every domain's codes is `modules/_core/src/domain/errors.ts`; `server/use-cases`, `app/use-cases` and the texts' test read it (the person, 2026-11-22).
- The web and the mobile app call the API only through the hooks of `modules/_core/src/app/use-cases`, never `fetch` or the `hc` client in a screen. Every failure reaches them as an `ApiError` with a domain code (`_shared/api-error.ts`); a screen only turns it into its text with `errorKeyOf`, from the gate `@workampo/core/app/use-cases` (the person, 2026-11-23).
- Translate to HTTP in one place, `packages/server/src/http/problem-json/problem-json.ts`: `problem+json` (RFC 9457) with a stable `code` the interface translates.

## Data access

- Always through the domain's `_repo/<table>.d1.repo.ts`, or `_shared/_repo/` for what no domain owns; explicit columns, never `SELECT *`; every list has a maximum page size; no queries in a loop.
- Repos receive the company's database client from `_shared/_repo/shard.d1.repo.ts` once the company shard exists (today `@workampo/server/db/d1-global-db`); never use the D1 binding directly. Logic and routes name the bindings by the type `GlobalDbEnv` of `@workampo/server/db/global-db-env`, never `D1Database`: that type lives only in repos, in `packages/server/src/db/` and in `_shared/rate-limit/` (a critical path whose limit is built on D1 on purpose, [ADR-0073](../adr/0073-frontend-stack-and-rate-limiting.md)), so a change of engine touches the repos and `packages/server/src/db/`. `pnpm check:repo` rejects it.
- `_shared/_repo/` is the module's `_repo/` ([ADR-0098](../adr/0098-code-conventions-and-api.md)) for the tables no domain owns (`core_shard`, the rate-limit counters: one repo per table, named for the table, `shard.d1.repo.ts` and `rate-limit-counter.d1.repo.ts`) and, when two domains or a report need them, for queries that cross domains: read only and inside one database (no JOIN between `DB_GLOBAL` and a shard, that is composed in the logic). Writing a domain's tables stays that domain's. A domain imports only its own `_repo/` and `_shared/_repo/` (dependency-cruiser, `repos-of-own-domain-or-shared`), and `pnpm check:repo` rejects a `.repo.ts` outside a `_repo/`.
- Every write of a company's data counts its area with `countChange` (`_shared/rate-limit/company-change/company-change.ts`), right before the write, so a refusal or a replay does not count. Every area has its own counter and the same limit, `RATE_LIMIT_CHANGES_PER_COMPANY`; a new area adds its name to `CompanyChangeArea`. A limit of its own is an exception, with its reason in the ticket (the person, 2026-12-23; [ADR-0073](../adr/0073-frontend-stack-and-rate-limiting.md)).
- Drizzle builder only; no SQLite-specific SQL (`strftime`, JSON functions, `ROWID`, `AUTOINCREMENT`). If unavoidable, isolate it and comment why.
- Split long lists (many parameters, big `batch()`) inside the repo (D1 limits).
- Text search through a normalized lowercase column, not `COLLATE NOCASE`; escape `LIKE` wildcards. Alphabetical order by the normalized column.
- Anything atomic is one repo function that receives what was decided and runs it all at once (`batch()` in D1, a transaction in another engine); logic never composes unexecuted queries, and a repo turns an engine error the logic must react to into a neutral error ([ADR-0077](../adr/0077-database-engines-behind-the-repos.md)).
- Drizzle `casing: 'snake_case'`: write camelCase once in TypeScript.
- Migrations: one change each, an applied one is never edited ([ADR-0033](../adr/0033-expand-contract-migrations.md), [ADR-0044](../adr/0044-migrations-reference-data-seeds-and-backfills.md)).

### Tables

- `tenant_id` on every company table; indexes on company tables start with `tenant_id`.
- Name the table by its glossary concept, after its module's prefix (`core_` for the core, `<id>_` for a module, [ADR-0097](../adr/0097-modules-code-and-seams.md)): a membership is not `core_company_user`. A name exists in only one database.
- **No table name carries a plural** (the person, 2026-12-24), not even the last word of a compound: name it by what one row is. A technical link without a name of its own is `<entity>_<entity>`. `pnpm check:repo` rejects a plural ([`scripts/conventions/table-names/`](../../scripts/conventions/table-names/table-names.mjs)), with no exceptions ([ADR-0098](../adr/0098-code-conventions-and-api.md), Update of 2026-12-31).
- How a table's name starts and ends (the person, 2026-12-24):
  - A table that makes no sense without its owner starts with the owner's name: `core_member_access`, `core_company_contact`.
  - What is understood alone has its own name: `core_view`, `core_staff`, `core_invitation` (when someone is invited there is no member yet, only an email).
  - The variant of the backoffice or of support has its name after the concept: `core_view_staff`, `core_invitation_staff`, `core_audit_event_support`.
  - The adjective does not go first: `core_view_last`, not `core_last_view`.
- Which database: `DB_GLOBAL` holds what is needed before knowing the shard or between companies (users, sessions, registry with name and logo, members, invitations, billing, plans, flags, staff); the shard holds what the company creates. Declare each table in `schema/global.d1.ts` or `schema/shard.d1.ts`, one schema per engine ([ADR-0077](../adr/0077-database-engines-behind-the-repos.md)) ([ADR-0098 point 5](../adr/0098-code-conventions-and-api.md) has the full list).
- Deleting a company touches two databases: mark it "being deleted" first, then a Workflow purges the shard, then the global data.

| Topic | Rule |
|---|---|
| Primary key | `id` UUIDv7 without prefix, generated by the app, when the row is addressed by URL/API or referenced. Composite key on 1:1 extensions and never-addressed links. In the shard the key is `id` alone |
| References | `<entity>_id` singular; the company is always `tenant_id`; across databases only the ID, no foreign key |
| Booleans | `is_` / `has_` |
| Instants, dates | `_at` instants (ISO text, UTC); `_on` dates without time |
| `created_at` | On every table, set by the app; technical tables such as rate-limit counters go without it (the person, 2026-11-23) |
| `updated_at`, `updated_by` | On tables people edit; equal to creation the first time |
| Author | No generic `created_by`; only domain-named authors the product shows (`invited_by`) |
| `status` | Only with a lifecycle, domain values, and a `CHECK` |
| Enumerations | Text with `CHECK`; no magic numbers |
| JSON | Only for free-form structure; validate with Zod on read and write |
| Money | `amount_cents` (integer) + `currency` |
| Emails | Normalized lowercase column with a unique index |
| Short code | `alt_key`, text `NOT NULL`, stored normalized, on every table whose records have an address of their own ([ADR-0098](../adr/0098-code-conventions-and-api.md) Update 2026-12-19; its format is point 6 of [ADR-0095](../adr/0095-company-people-live-in-their-shard.md)). Unique index `uq_<table>__tenant_id_alt_key`; in `core_user` and `core_company`, unique without `tenant_id`. The app generates it at random, never sequential, and when the insert collides with the unique index the use case generates another and tries again. It never changes |
| Nulls | `NOT NULL` by default; nullable only if empty means something |
| Lengths | Validated with Zod |

- `CHECK`s: `<table>_<column>` (`core_member_access_role_key`); `pnpm check:repo` rejects one that does not start with the name of its table.
- Indexes: `idx_<table>__<columns>`, `uq_<table>__<columns>`; index every reference column; uniqueness per company where it applies.
- Concurrency (ticket 548): a table whose rows several people edit on screen has `version` (`integer().notNull().default(1)`), one more with every change of the row, whoever makes it (moving, turning off, undoing), but not with what is only recalculated (the path of what is inside a unit that moves). Units, the company and its settings have it.
  - **Server**, `use-cases/_shared/`: the schema of the PATCH takes `version: rowVersion`; the use case refuses with `isStale` after its other refusals, and the same value is no change (no write, no entry, no new version); the repo sets `nextVersion` in every write of the table and asks `isVersion` in the same statement, also in the `when` of its history entry.
  - **App**: the hook that saves sends through `saveOnVersion` (`use-cases/_shared/edit-version/`), which reads the row again and repeats the change when someone else changed another datum, and throws `EditConflict` when it was the same one. `SavedField` and `SavedSelect` show the notice: the screen only passes the hook `edited`: `shown`, `mine` and the `from` they give to `send`; without it, someone else's change of the datum goes unnoticed. One person's changes of a row go one after another, with the `scope` of the mutation.
  - A row in another database has its own `version`, and each datum travels with its row's (the company's context brings `version` and `configVersion`).
- Deletion: real delete by default, with its `core_audit_event` row (saved views have none). Soft delete only where the product offers undo or restore, as a `status` value (`archived` / `deleted` + `deleted_at`); the repo filters it by default, unique indexes are partial, a Workflow purges after N days.
- History: `core_audit_event` is append-only (`id`, `tenant_id`, `actor_id`, `action`, `target_type`, `target_id`, `changes`, `consequences`, `request_id`, `created_at`), in the company's shard; what support does goes to `core_audit_event_support`, in `DB_GLOBAL`. A repo writes the change with `writeWithHistory` (`use-cases/_shared/_repo/audit-event.d1.repo.ts`), which puts the entries in the same atomic write (`batch()` in D1, a transaction in another engine), no triggers, with the event declared beside the module's `module.ts`, which exports it (`coreAuditEvents` in the core, in `module.audit-events.ts`, so the web's first load leaves it out), and says how it is undone or why it is not (`undo`) and the change's own condition, so a change that writes nothing leaves no entry. The views a person saves of a table leave none: they are their own preferences ([ADR-0098](../adr/0098-code-conventions-and-api.md), 2026-12-25). `changes` and `consequences` hold ids and changed fields only (a person is their user id, never a member id, a name or an email), never secrets.
- Tests: each integration test starts from a clean database with migrations applied, data from the factories ([ADR-0029](../adr/0029-testing-strategy.md)).

## IDs, dates, money

- IDs: UUIDv7 generated by the app (`@workampo/server/crypto/uuid`), branded types (`CompanyId`, `UserId`).
- Dates: UTC and ISO 8601 in the database and the API; format only in the interface with `Intl`.
- The current time (note 561): a use case takes it **once, at its start**, and passes it down to the domain functions and repos it calls; nothing below it reads the clock (`Date.now()`, `new Date()`), so one operation has one instant (`created_at` and `updated_at` equal the first time) and a test fixes it with `vi.setSystemTime` instead of faking each call.
- Money: integer minor units plus currency; format only in the interface with `Intl`.

## Validation, config, imports

- Zod only at the boundaries (API input, forms, environment variables). Types inferred from Zod and Drizzle, never duplicated by hand.
- **What a person types and the app compares or keeps unique** (a company or unit name, a unit kind, and those to come: Ganado's lots, templates, medicines) goes through `personText` of `modules/_core/src/domain/_shared/person-text/person-text.ts` (trim and Unicode NFC) before it is compared, checked unique or stored, and a case-insensitive comparison works on that value. The same name with its accent typed as one character or as a letter plus a combining accent is one name (the person, 2026-12-20, note 573: «que aplique a cualquier tema»).
- Bindings and variables typed and validated in `env.ts`; no loose reads of variables elsewhere. The environment is parsed once per request by a middleware into `c.var.env`, and its types have one source, `env.ts` (the person, 2026-11-22). Only the deploy metadata (`ENVIRONMENT`, `APP_VERSION`, `GIT_SHA`, `CF_VERSION_METADATA`) is read from the raw bindings, by `/health`, the version header and error tracking, so they answer even when the configuration fails to parse (the person, 2026-11-23).
- Utilities without I/O of one capability live in `_shared/<capability>/`; the technical ones in `packages/server/src/<family>/`: `crypto/` (random tokens, SHA-256, UUIDs), `http/request-origin.ts` with the one `RequestOrigin` type (the person, 2026-11-22; ADR-0098).
- The API's typed contract is `src/server/use-cases/contract.ts` (type-only `AppType`): `app/use-cases` imports it as `#server/use-cases/contract`, its only import from `server/`, never a path into `apps/` (the person, 2026-11-22; path, the person, 2026-12-02).
- Local secrets only in `.dev.vars` (ignored); commit `.dev.vars.example` with names, no values. Staging and production secrets live in the GitHub Environments (`stg`, `prod`). The deploy script's `--var` is **only for public values** (it installs a plain-text binding that anyone who can read the Worker's configuration sees; today only `SENTRY_DSN` goes that way). **A secret the Worker itself reads has no delivery or rotation mechanism built yet**: `WORKOS_API_KEY` reaches GitHub only for the smoke step, and the repo does not describe how it reaches the Worker. `wrangler secret put` creates an untagged version and makes `/health` lose its SHA ([deploy runbook](../runbooks/deploy.md#tokens-and-permissions)), so it is not the answer either. Until a ticket builds that mechanism, a change that needs a new Worker secret stops with a «PARADA:» for the person. Public config in `vars` of `wrangler.jsonc`; no `.env.<environment>` files.
- **Adding a configuration value** (note 561), every step: (1) its type in `env.ts` (the core's in `modules/_core/src/server/use-cases/env.ts`, the platform's in `packages/server/src/env/env.ts`; a secret the core reads that `wrangler types` does not generate goes in `extraVariablesSchema` of the core's file); (2) its name, with no value, in `apps/api/.dev.vars.example` when it is a secret or a local override; (3) its public value in `vars` of `apps/api/wrangler.jsonc`, local and each environment, then `wrangler types` (the `typecheck` script of `apps/api` runs it) to refresh `worker-configuration.d.ts`; (4) for a public value, the GitHub Environment variable in `stg` and in `prod`, and the `env` that reads it in every workflow that runs the deploy script: the two deploy jobs of `.github/workflows/deploy.yml` and `.github/workflows/deploy-all.yml` (the recovery deploy); a manual deploy exports it before `node scripts/deploy/deploy.mjs <env>`; (5) `scripts/deploy/deploy.worker.mjs`, which passes it with `--var`; (6) `scripts/cloudflare/provision/provision.mjs` when it names a resource (a database, a KV or a queue), and `project.yaml` (`secrets`) when it is a secret. A secret is never in `vars` nor passed with `--var`: for one, do steps 1, 2 and 6 and stop as said above.

## Permissions

- Actions are born in code with their scope (company or unit) and an immutable key; roles and what they allow live in the database; accesses tie a member, a role and a unit ([ADR-0072](../adr/0072-organization-units-and-scoped-roles.md)) (the person, 2026-11-23).
- Effective permissions (`MemberPermissions`) are the union of the active accesses on the unit and its ancestors, computed on each request and never stored. `can(permissions, { action, unitPath })` is a pure function in `modules/_core/src/domain`; the API loads the data and decides, the interface uses the same function only to show or hide. A company-scope action is checked on the root.

## External dependencies

- Provider services and libraries (auth, payments, email, error tracking, analytics, Cloudflare non-database APIs): behind our own adapter per capability, named for what it does (`access/identity/`, in the one domain that uses it; `_shared/payments/`, `_shared/email/`; the platform's in `packages/server/src/`, such as `error-tracking/`). Expose our own types, ship a fake for tests. Adapters live in `apps/<app>/src/_shared/<capability>/`; they move to `packages/integrations/` when several apps need them.
- Base frameworks (Hono, React, Zod, Drizzle, router, frontend state): use directly. UI components come only from `packages/ui`.
- Utilities (dates, IDs, money, slugs): own helpers in `_shared/` over `Intl` and `crypto`; no library unless needed.
- Classify every new dependency in the PR: provider (with an adapter and a dependency-cruiser rule) or base (with a reason).
- Webhooks: each provider has an event → handler registry in its adapter, with a test that every event is registered exactly once. Order: verify signature, validate payload with Zod, check idempotency (processed IDs in `DB_GLOBAL`), call the use case.

## Interface

- All CSS lives in `packages/ui/src/styles/`; apps import `@workampo/ui/styles.css` (the person, 2026-11-22).
- Typography through `Text` and `TextLink` of `packages/ui`; screens carry no typography classes (the person, 2026-11-22). Nor layout classes: a form is `Form` of `packages/ui` (fields 16 px apart, the browser's validation off) (the person, 2026-11-23).
- Styles: only tokens ([`packages/ui/src/styles/tokens.css`](../../packages/ui/src/styles/tokens.css)) and Tailwind scale classes; no arbitrary values (`text-[20px]`), in `packages/ui` either: a size or shadow the scale lacks becomes a token (`text-body`, `--shadow-field-focus`) (the person, 2026-11-23). What `packages/ui` uses inside, such as `cx`, lives in its `src/_shared/`.
- Texts through i18n keys, never literals ([ADR-0047](../adr/0047-i18n-from-the-start.md)).
- Search `packages/ui` and [`docs/design/components.md`](../design/components.md) before creating a component.
- Load only what a screen needs (the person, 2026-11-22; [ADR-0073](../adr/0073-frontend-stack-and-rate-limiting.md) point 4):
  - Every route is lazy (`.lazy(() => import(...))`, one split per screen) and the router preloads on intent.
  - Heavy pieces inside a screen (editors, charts, maps, date pickers) are imported when opened, with a skeleton meanwhile.
  - Translations load per language and namespace on demand; never import a locale file statically in the web.
  - The initial JS of `/login` and of the signed-in shell stays under the budget the web check enforces.
- Where state lives (the person, 2026-11-22; [ADR-0073](../adr/0073-frontend-stack-and-rate-limiting.md) point 5):
  - Server data: only the TanStack Query cache of `modules/_core/src/app/use-cases`; never copied into context or `useState`.
  - Shareable or restorable state (company, filters, search, page, sort, open drawer): the URL.
  - UI state: local `useState`, lifted only as far as needed. Form state: react-hook-form in its screen.
  - Context: only rarely-changing app-wide values not from the server (router, query and i18n providers, theme, toast queue), in `modules/_core/src/app/web/_shared/` with a one-line why. Exception: `modules/_core/src/app/use-cases/_shared/` defines the contexts of its own dependency injection (the API client); each app mounts their providers in its `_shared/providers/app-providers.tsx`.
  - Shared or persisted client state: a Zustand store in `modules/_core/src/app/use-cases` with injected storage, versioned with a migration; never personal data, tokens or server data. No other global state library without an ADR.

| Level | Where | Rule |
|---|---|---|
| Global | `packages/ui` | No business knowledge; data and texts by props; no server fetching; accessible; component tests; documented in `components.md` |
| App-shared | `apps/<app>/src/_shared/components/` | Knows the app, not a domain |
| Feature | inside its domain | Thin: composes global components with the domain's data; no own styles |

- Promotion: what already exists in the design system is global from day one. What is born in a feature stays there until its second real use, then moves to `_shared/` or `packages/ui` in the same PR. Never generalize a single use.
- Route files (`_shared/router/`, every `<domain>.route.ts` and `<feature>.route.ts`) only map URLs to page components and set route options (lazy import, loaders, guards, search validation, preload): no markup, no `className`, no inline JSX layout. A layout is a component in its own file (the person, 2026-11-22).

## Tests placement

- Setup of a package's tests in `<package>/test/setup.ts`; helpers tests import in `src/_shared/testing/`; the API's generic ones (`newEmail`, `newIp`, `postJson`, `expectProblem`) in `packages/server/src/`, and the session ones (`signIn`, `me`, `sessionToken`, `expectNoSession`…) in `access/access.test-support.ts`. The fake provider's fixtures come from `fake-identities.ts`, never copied (the person, 2026-11-22).
- Unit next to the code (`x.test.ts`), integration `*.int.test.ts` beside the code it covers (the use case's folder, or the feature's root for a flow); strategy in [ADR-0029](../adr/0029-testing-strategy.md). Each approved living-spec example has a test that cites its `@id`.

## Blank lines

Biome keeps blank lines but never adds them; apply this by hand (the person, 2026-11-22):

- One blank line separates logical blocks: after a group of guard clauses and the values they lead to; before and after an `if`, `for`, `while`, `try` or `switch` whose body spans several lines; before the final `return` of a function with other statements before it.
- A single-statement `if` stays on one line when it fits; otherwise Biome puts the body on its own indented line.
- No blank line right after an opening brace or right before a closing one.

## Code shape

Rules of the person (2026-11-22). Biome enforces 3, 4 and 6 (`noUselessElse`, `useMaxParams` with `max: 2`, `noNestedTernary`); the rest is by hand.

1. **File order**: imports, constants, then what the file exports, then its private helpers.
   ```ts
   const HOUR = 3600
   export function hitRateLimit() { … sha256Hex(subject) … }
   async function sha256Hex(text: string) { … }
   ```
2. **Use case sections**, each separated by a blank line: validate input, load, decide (the pure domain rule), persist, respond.
   ```ts
   const input = verifyCodeSchema.parse(body)

   const [userBySubject, userByEmail] = await Promise.all([…])

   const decision = decideSignIn({ identity, userBySubject, userByEmail })

   await repo.batch(…)

   return c.json({ user }, 201)
   ```
3. **Early returns, not nesting**: the conditions that cut go first and the normal path stays unindented; no `else` after a `return`.
   ```ts
   if (!session) return problemJson('access.unauthenticated')

   return next()
   ```
4. **More than two parameters → one named object**, so call sites read `rateLimitKey({ purpose, subjectKind, subjectHash })`. A component's props keep their type inline, in the signature. They get a named type (`HistoryRecordProps`) only when another file uses it, when it has variants (a union), or when it is long (more than about eight props, or several with their own comment). Existing components change only when they are touched for another reason (the person, 2026-12-23).
5. **Tests in three sections** separated by a blank line: arrange, act, assert. The test name cites the example it covers as `@id:access-96-9`, the form `pnpm check:pr` looks for.
   ```ts
   it('@id:access-96-9 an unverified email is refused', async () => {
     const identity = unverifiedIdentity()

     const decision = decideSignIn({ identity, userBySubject: null, userByEmail: null })

     expect(decision).toEqual({ kind: 'refuse', code: 'access.email_not_verified' })
   })
   ```
6. **No nested ternaries**: a ternary picks between two cases; more cases use early-return `if`s or a lookup map.
   ```ts
   const STATUS_BY_CODE = { 'access.invalid_code': 400, 'access.too_many_attempts': 429 }
   ```
7. **Type assertions (`as`) only at an edge** (the person, 2026-12-23): first let TypeScript infer the type, with a check (`if`, `instanceof`) or the Zod schema. `as` is for what it cannot know: the browser, a library, a query with poor types. Never on outside data that was not validated. `as unknown as` and `as never` always carry a comment with their why. Tests may use `as` to read responses and build fakes; `as const` is not an assertion. Existing ones change only when their file is touched for another reason.
8. **Return types where they are a contract** (the person, 2026-12-23): written on what the domain and `packages/protocol` export, and on any function that returns several cases (a union such as ok or refused with its reason). Inferred in components, hooks, queries and internal functions, unless writing it makes something clearer. Zod schemas and the functions that build them are always inferred. Existing functions change only when their file is touched for another reason.

## Short files of one kind

Rules of the person (2026-12-06) so that a file does not grow with code of different kinds and can be followed at a glance. They apply to `apps/`, `modules/` and `packages/`; rules 1 and 2 also to `scripts/`, the code of the tools. `pnpm check:repo` enforces 1, 2, 3, the count of 4 and that no `<svg>` is inline outside an icons file, the logo or a test helper (`fileLengthErrors`, `testFileLengthErrors`, `componentExportErrors`, `privateComponentErrors`, `inlineIconErrors` in [`scripts/conventions/file-rules/file-rules.mjs`](../../scripts/conventions/file-rules/file-rules.mjs)), with no list of exceptions; the rest is by hand.

1. **A code file has at most 200 lines.** Tests have their own limit (rule 2); `.d.ts` and generated files do not count (the same filter as the piece folders). A file that does not fit is split by part, in its piece's folder: a part is named after the piece (`menu.item.tsx`), a part with its own test gets its subfolder, and a folder past 12 code files, tests included, is split into two pieces (one folder per piece, below).
   ```text
   packages/ui/src/overlays/menu.tsx (491 lines) → overlays/menu/ with menu.tsx, menu.item.tsx, menu.radio.tsx and their tests
   packages/ui/src/layout/app-shell/app-shell.tsx (725 lines) → app-shell/ with its parts app-shell.*.tsx and the pieces sidebar/ and side-menu/
   ```
2. **A test file has at most 400 lines.** It is split by scenario or by what it tests, never by line count; each new file keeps the original's name and suffix. Setup that two or more of them share goes to one `<original>.test-support.<ext>` beside them: it is code, so at most 200 lines and it counts toward the folder's files; when it does not fit, it is split by part with the piece's name (`<original>.<part>.test-support.<ext>`), and setup that several pieces share goes to the `_shared/` of their common parent. The limit is double the code one because a test reads top to bottom as one scenario, with its setup and expectations.
   ```text
   workspace.route.test.tsx → workspace.route.home.test.tsx, workspace.route.shell.test.tsx, workspace.route.test-support.ts
   ```
3. **A `.tsx` exports one component.** The one exception is a compound family of `packages/ui` that is a single API: every exported name starts with the file's name in PascalCase, always within rule 1; when it does not fit, the family becomes a folder with one file per part.
   ```ts
   // packages/ui/src/forms/form/form.tsx: one family, one API
   export function Form() { … }
   export function FormActions() { … }
   // system-pages.tsx exported NotFoundPage and ErrorPage: now not-found-page.tsx and error-page.tsx
   ```
4. **At most two private components per file**, and only when that file alone uses them; otherwise they go to a sibling file. Icons count, and they are never inline in a component: they go to the icons file of their folder or family.
   ```tsx
   // packages/ui/src/layout/app-shell/items/_shared/about-button.tsx
   {AppShellIcons.about}   // from icons/app-shell-icons.tsx, not <svg viewBox="0 0 16 16">…</svg> inline
   ```
5. **One kind of code per file**: the `.tsx` renders; stateful logic that grows goes to a named hook; a calculation with no state or effects is a pure function in a sibling `.ts`, not a hook; constants and types another file uses go to their own file.
   ```text
   segmented.tsx renders · segmented.hook.ts swaps in the tooltip · load-tooltip.ts loads it on demand · avatar-initials.ts computes the initials
   ```
6. **Logic above the JSX is pulled out by concept, not by volume.** Each hook does one thing and its name says it (`useRailPeek`, not `useSidebarLogic`). Pull it out when there are two or more effects, when the logic above is already as long as the JSX, or when it deserves its own test; a toggle or a lone `useState` stays. First in the same file, below the component; it moves to `<component>.hook.ts` when it grows or has its own test. A hook that returns many unrelated things is a catch-all and does not count. Models: `useRail` ([`company-shell.page.tsx`](../../modules/_core/src/app/web/companies/workspace/company-shell/company-shell.page.tsx)), `useLanguageChoice` ([`i18n.language-choice.hook.ts`](../../modules/_core/src/app/web/_shared/i18n/i18n.language-choice.hook.ts)), `useIsCut` and `useLastInput` (`packages/ui/src/layout/app-shell/`), `useRailPeek` (`sidebar.hook.ts`: whether the rail floats on hover, focus, Esc or an open menu, and its handlers) and `useToastLifecycle` (`toast.hook.ts`, with its test). The limit: [`AboutMenu`](../../modules/_core/src/app/web/companies/workspace/company-shell/_shared/about-menu.tsx) keeps `copy()` with `open` and `copyFailed` inline; a `useCopyVersion()` would hold one effect-free handler and two flags only that menu reads, so it does not pay.
   ```tsx
   // packages/ui/src/layout/app-shell/sidebar/sidebar.tsx: it renders; the peek state lives in sidebar.hook.ts
   const peek = useRailPeek(collapsed)
   return <aside {...peek.handlers}>…</aside>
   ```

## Logs and comments

- Logs: structured JSON with request id and company id, no personal data. Errors go to Sentry through its adapter, sent with `ctx.waitUntil`. The one exception: with `ENVIRONMENT` equal to `local`, an unexpected 500 also writes the error, its stack and its causes under the same reference; anywhere else it never does (note 661).
- Comments: English, only for the why. Workarounds for free-plan limits carry the `paid-plan(<decision>)` mark ([ADR-0056](../adr/0056-async-work.md)).

## Decided later

Use of feature flags in code. Do not invent a convention for these: it is decided with the first PRD that needs it.
