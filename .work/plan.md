PRD #379 · Ticket #393 · Branch: feature/393-packages-server-http-entorno-y-version

Scope: the rest of ADR-0090 point 1, with the seams of its Update of 2026-12-12 (decisions a-f, approved by the person: «Apruebo a-f»). Behaviour does not change: the API answers the same, with the same headers, codes and logs.

## Seams and sharing

No provider, adapter, text or screen changes. The ticket moves code, splits two files along a seam and changes imports.

**Target layout.**

```text
packages/protocol/                 NEW, @workampo/protocol: pure, no deps; what the Worker and its clients agree on
  package.json                     explicit exports ./api-errors, ./client-version; scripts typecheck, lint, test
  tsconfig.json                    extends tsconfig.base.json, no Workers types
  vitest.config.ts                 one node project
  src/api-errors.ts                API_ERROR_CODES, ERROR_REFERENCE, isErrorReference  (from core domain/_shared/api-errors.ts)
  src/client-version.ts (+ test)   CLIENT_VERSION, BUILD_DATE, validators              (from core domain/_shared/client-version.ts)

packages/server/src/               + @sentry/hono (moves from modules/_core) and @workampo/protocol in package.json
  http/create-app.ts               createApp({ parseEnv, routes, pages })              (a)
  http/api-behaviour.ts (+ test)   without the Retry-After branch                      (e)
  http/problem-json.ts (+ test)    ProblemError<C extends string = string>, problemJson({ code: string }) (c)
  http/client-version/app-version-header.ts, client-version-log.ts
  env/env.ts (+ test)              platform schema, PlatformBindings, parsePlatformEnv, parsedEnv(parseModuleEnv) (b)
  env/app-env.ts                   AppEnv<ModuleEnv = {}, ModuleBindings = {}> (b; was _shared/http/app-env.ts)
  env/cloudflare-version.ts        deployedSha, versionId (from client-version/)
  error-tracking/sentry-error-tracking.ts
  testing/api-requests.ts          newEmail, newIp, postJson({ cookie? }), expectProblem (f)

modules/_core/src/server/use-cases/
  env.ts (+ env.test.ts)           NEW root gatherer: the core's schema, parseCoreEnv, CoreEnv, the core's AppEnv (b)
  contract.ts                      coreApi.use(retryAfter) before its .route()s; AppEnv from ./env
  _shared/rate-limit/retry-after.middleware.ts (+ test)   NEW: the Retry-After of a 429 from the window (e)
  access/access.test-support.ts    NEW: signIn, me, sessionToken, sessionCookie, countUsers, expectNoSession (f)
```

- **a. `createApp({ parseEnv, routes, pages })`.** Same middleware and order as today: `errorTracking`, `clientVersionLog`, `versionHeaders`, `/api/*` response headers, `csrf()` on `POST /api/*`, `parsedEnv(parseEnv)` on `/api/*`, body limit, `notFound`, `onError`; then each function of `pages` (`mountProviderPages`), then `app.route('/', routes)`. `apps/api/src/index.ts`: `createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [mountProviderPages] })`; its `/__debug/error` uses `parsedEnv(parseCoreEnv)` from the package. `index.test-support.ts` builds its own app from the package's pieces as today.
- **b. Environment.** The package's schema keeps `APP_VERSION`, `APP_BUILD_DATE`, `MIN_CLIENT_VERSION` (validated with `@workampo/protocol/client-version`), `ENABLE_DEBUG_ERROR`; `PlatformBindings` declares the raw ones it reads (`ENVIRONMENT`, `CF_VERSION_METADATA`, `GIT_SHA`, `SENTRY_DSN`, `APP_*`, `MIN_CLIENT_VERSION`) without the global `Env` of `apps/api` (as `packages/server/test/env.d.ts` already avoids it). `parsedEnv(parseModuleEnv)` sets `c.var.env = { ...parsePlatformEnv(c.env), ...parseModuleEnv(c.env) }`. The core's `use-cases/env.ts` holds today's discriminated union on `IDENTITY_PROVIDER` minus the platform's keys, the `TENANT_HOST_SUFFIX` rule, `Bindings = Env & { WORKOS_* }`, `parseCoreEnv` (with today's `IDENTITY_PROVIDER ?? 'workos'` default) and `export type AppEnv = PlatformAppEnv<CoreEnv, Bindings>`. Every router, middleware and test of the core imports `AppEnv`/`ParsedEnv` from there. `env.test.ts` splits: the platform's cases to `packages/server/src/env/env.test.ts`, the core's to `use-cases/env.test.ts`.
- **Where the moved tests run.** Today `api-behaviour.test.ts`, `problem-json.test.ts` and `env.test.ts` run in the core's `core-api` project (Workers). In the package, `problem-json.test.ts` and the env tests are pure and run in its node project; `api-behaviour.test.ts` reaches `@sentry/hono/cloudflare` through `apiOnError`, so T8 runs it in the package's Workers project (rename to `.int.test.ts` or include it there), whichever keeps it unchanged in what it asserts. `testing/api-requests.ts` uses `exports.default.fetch` from `cloudflare:workers`: T8 makes it typecheck in the package by declaring what it needs in `packages/server/test/env.d.ts`, as #367 did for the bindings, never the `Env` of `apps/api`.
- `AppEnv` lives in `env/app-env.ts` (the Update puts it in `env/`), so `env/` and `http/` never import each other: `http/` imports `env/`, never the reverse (`no-circular`).
- **c. Errors.** `access/errors.ts` and `companies/errors.ts` extend `ProblemError<ErrorCode>` (the core's union), so their types do not loosen. `domain/errors.ts` takes `API_ERROR_CODES` from `@workampo/protocol/api-errors`; `app/use-cases/_shared/api-error.ts` takes `isErrorReference` from there; `apps/api/src/index.errors.int.test.ts` takes `ERROR_REFERENCE` from there. The domain stays pure: `domain-is-pure` forbids only frameworks and `apps/`.
- **d. Client version.** `version-watch.ts` (web), the package's `env/` and `http/client-version/` import `@workampo/protocol/client-version`. `domain/_shared/client-version*` and `domain/_shared/api-errors.ts` leave the core.
- **e. Retry-After.** `retryAfter` (`createMiddleware<AppEnv>`): after `next()`, on a 429, sets `Retry-After` from `c.var.env.RATE_LIMIT_WINDOW_SECONDS`, `windowStart` and `windowEnd`, same formula as today. `contract.ts` uses it before mounting the routers, so every domain's 429 passes through it. `apps/api/src/index.errors.int.test.ts` («a 429 carries Retry-After…») stays as the end-to-end proof; the middleware gets a unit test.
- **f. Testing.** The package's `postJson` takes `cookie?: string` instead of `sessionToken`; its two callers in the core pass the session cookie through `access.test-support.ts` (`sessionCookieHeader(token)` or an equivalent helper there). `expectProblem` in the package checks status, content type and code; the six tests that use it also call `expectNoSession(response)` from `access.test-support.ts`, so the assertion stays. `apps/api/test/api-requests.ts` takes `newEmail` and `newIp` from the package.

**Rules that name a moved path** (ADR-0090 point 6), same limit:

- `.dependency-cruiser.cjs`: `identity-provider-seam` exempts `access/access.test-support.ts` instead of `_shared/testing/`; `error-tracking-seam` allows only `packages/server/src/error-tracking/sentry-*.ts`; `no-tests-in-production` exempts `packages/server/src/testing/`. `packages-not-from-modules` already covers `packages/server` and `packages/protocol`.
- `scripts/conventions/api-rules.mjs`: the `API` scope and `isTest` cover `packages/server/src/` (its `testing/` counts as test); `RAW_ENV_READERS` names `packages/server/src/env/env.ts` and `packages/server/src/http/client-version/app-version-header.ts` instead of the old paths (`apps/api/src/index.ts` stays). The note of #367 on the issue.
- `scripts/conventions/structure-rules.mjs`: `GATHERERS` gains `env.ts`; `OWN_LAYOUT` gains `packages/protocol` (a one-purpose package, its files at the root of `src/`, like `packages/i18n`).
- `docs/procedures/critical-paths.md`: `packages/server/src/http/create-app.ts` replaces the old path. `_shared/rate-limit/**` already covers the new `retry-after.middleware.ts`.
- `knip.json`: only if knip reports the new package or the moved Sentry deps; no ignore without its reason.

**Docs.** `docs/process/code-conventions.md`: the «Pending» mark says #393 landed (only #368 left); the root gatherers list gains `use-cases/env.ts`; the example tree names `packages/server/src/http/problem-json.ts`; `packages/protocol` joins the paths. ADR-0090 and ADR-0079 Updates are already written (2026-12-12).

## Data model

No change.

## API contracts

No change: same routes, statuses, problem+json bodies, `api.*` codes and headers (`Retry-After`, `Cache-Control`, `X-Content-Type-Options`, `X-App-Version`, `X-Min-Client-Version`). The hc `AppType` is still `typeof coreApi`.

## Migrations

None.

## Flags

None.

## Analytics events

None.

## Risks

- **A critical path changes path** (`create-app.ts`: CSRF, body limit, error chain) and the rate limit gains a file. Mitigation: `git mv` first, then the minimal edits; the middleware order is kept line by line; `index.errors.int.test.ts`, `index.routes.int.test.ts` and `index.versions.int.test.ts` of `apps/api` (unchanged assertions) prove the chain; security pass of the reviewer.
- **The Retry-After moves inside the core's routes.** A 429 answered outside `coreApi` would lose it; today only the core's rate limit answers 429. The end-to-end test above stays.
- **The env split changes where a bad variable fails first** (the platform's parse runs before the module's). The observable result is the same 500 `api.unexpected`; the split tests cover each side.
- **Types of `AppEnv`.** The routers' `Hono<AppEnv>` must keep `c.var.env` typed with both sides, and `requireMember`/`requireSession` keep their variables. `pnpm check` typecheck covers it.
- **A new workspace package.** pnpm install, turbo, biome and knip must see `packages/protocol`; the lockfile changes (not reviewable). Done in the task that creates it.
- **Sentry deps move** (`@sentry/hono`, maybe `@sentry/cloudflare` as its peer) from `modules/_core` to `packages/server`; knip shows what is left unused.
- **PR size.** Estimate in `.work/tasks.md` Notes: about 91-93 reviewable files, under 100.
