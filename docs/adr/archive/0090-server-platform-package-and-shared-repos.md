---
status: superseded by ADR-0098
date: 2026-12-10
related: [53, 71, 73, 75, 77, 79, 89]
---

# ADR-0090: The server platform in `packages/server` and the shared repos in `_shared/_repo/`

## Context

The core's `modules/_core/src/server/use-cases/_shared/` holds code of very different nature: the HTTP plumbing (`http/`, `env.ts`, `client-version/`), the providers (`error-tracking/`, `identity/`), utilities (`crypto/`, `ids/`, `pagination/`), the D1 clients (`db/`), test helpers (`testing/`) and two capabilities with their own repo (`tenancy/`, `rate-limit/`). Most of it is technical and has nothing to do with the core's business, yet a second module ([ADR-0079](0079-modules.md)) could only reach it by depending on the core. And [ADR-0053](0053-code-conventions.md)'s Updates of 2026-11-23 and 2026-11-25 left an exception to the rule that a repo lives in its domain's `_repo/`: the technical capabilities keep their repo beside them (`rate-limit.d1.repo.ts`, `shard.d1.repo.ts`).

The person reviewed it on 2026-12-09 (ticket 364). They began by moving the schema and every repo together into `server/db/`, and changed it: what concerns `_repo` stays as it is now, inside each domain, and when needed a `_repo` with shared queries is made at module level. They also said not to apply it yet: not now, polish first and apply it in another round (quotes of ticket 364, translated from Spanish). This ADR writes the decision down; the code moves in two later tickets (point 7).

## Decision

Decided by the person (2026-12-09, ticket 364).

### 1. The technical platform goes to `packages/server`

1. **A new package, `packages/server`** (`@workampo/server`), holds what is technical in the whole project and runs in the Worker: `http/` (including `problem-json` and `create-app`), `env.ts`, `client-version/`, `error-tracking/` (Sentry), `crypto/`, `ids/`, `pagination/`, the D1 clients (`d1-global-db`, `d1-shard-db`, `unique-violation-error`, `global-db-env`) and `testing/`.
2. **The name says where the code runs**, as `src/server/` of each module does ([ADR-0079](0079-modules.md)). Discarded: `api-kit`, `platform` (it clashes with the label `area:platform`), `worker` and `runtime`.
3. **The D1 clients live here**, because it is where they run; `packages/db` keeps migrations, seeds and backfills, and each module's `src/server/db/` keeps only its schema ([ADR-0077](../0077-database-engines-behind-the-repos.md)).
4. **It imports no module**: a module takes the platform from `packages/`, never from the core, for anything technical. dependency-cruiser fails when `packages/server` imports `modules/`.
5. **A module's `_shared/` is then only its own logic and data**: `tenancy/` and `rate-limit/` (logic only, point 3), `_repo/` (point 3) and what a module needs that no domain owns. The folders listed in point 1 leave it.
6. The rule of [code conventions](../../process/code-conventions.md) «no technical-layer folders» (`controllers/`, `services/`) stays for modules, apps and `packages/ui`. It does not apply to `packages/server`, whose folders are technical capabilities by nature.

### 2. `identity/` goes to the `access` domain

The contract of the login provider, WorkOS, the fake provider of the local bundle and the choice between them ([ADR-0071](0071-identity-providers.md)) move from `_shared/identity/` to `use-cases/access/identity/`. It is part of how a person gets in, not platform, and only `access/sign-in` uses it. It sits at the domain level, not inside `sign-in/`, because the provider will also touch sessions and accounts (ticket 69). The tests of `apps/api` import it from the new path.

### 3. Every repo lives in a `_repo/`

1. **A `.repo.ts` exists only in `<domain>/_repo/` or in `use-cases/_shared/_repo/`, with no exception.** The exception for technical capabilities (`_shared/rate-limit/`, `_shared/tenancy/`) is removed; the repos of each domain stay in `<domain>/_repo/` as they are ([ADR-0053](0053-code-conventions.md), Updates of 2026-11-25; [ADR-0075](0075-api-entry-logic-and-data.md)).
2. **`_shared/_repo/` is the module's `_repo/`**: inside `use-cases/` there are only `_shared/` and one folder per domain, and `_shared/` has its `_repo/` like any domain. It has two uses:
   - **Tables that no domain owns** (`core_shards`, the counters of the rate limit): it reads and writes them. `_shared/tenancy/shard.d1.repo.ts` becomes `_shared/_repo/shard.d1.repo.ts`, and `_shared/rate-limit/rate-limit.d1.repo.ts` becomes `_shared/_repo/rate-limit-counter.d1.repo.ts`: one repo per table, named for the table.
   - **Queries that cross domains** (reports): read only, and inside one database; between `DB_GLOBAL` and a shard there is no JOIN, so that is composed in the logic. They enter when two domains or a report need them, never ahead of time. Writing a domain's tables stays that domain's.
3. **`tenancy/` and `rate-limit/` keep their logic in `_shared/`** and call their repos in `_shared/_repo/`.
4. **dependency-cruiser:** a domain imports only its own `_repo/` and `_shared/_repo/`. The conventions check ([`scripts/conventions/`](../../../scripts/conventions)) loses the exception for `_shared/`.

### 4. What does not change

- The repos of `access/` and `companies/` stay where they are, and the critical-zone file `companies/_repo/member.d1.repo.ts` does not move.
- Where the schema is declared ([ADR-0089](0089-module-seams.md)) and each database's migrations stay as decided.
- The names of files and folders (`<table>.d1.repo.ts`, `<use-case>/`) follow [ADR-0075](0075-api-entry-logic-and-data.md).

### 5. Changes to earlier decisions

Each one carries a dated Update that points here:

- **[ADR-0053](0053-code-conventions.md):** `_shared/` no longer holds the technical capabilities or their repos.
- **[ADR-0075](0075-api-entry-logic-and-data.md):** repos are in `<domain>/_repo/` or `_shared/_repo/`; only repos and the D1 clients of `@workampo/server` touch Drizzle.
- **[ADR-0079](0079-modules.md):** `packages/` also keeps the server platform (point 2.5), so what is platform and what is core changes.

### 6. Critical paths

The moves touch critical zones (`_shared/identity/**`, `_shared/rate-limit/**`, `_shared/tenancy/**`, `_shared/http/create-app.ts`, `_shared/db/d1-shard-db.ts`), so the two tickets that move them are `size:L` and `docs/procedures/critical-paths.md` and `scripts/build/no-fake-provider/no-fake-provider.mjs` point to the new paths in the same ticket as the move, and so does every dependency-cruiser rule that names a moved path (`identity-provider-seam` names `_shared/identity/`, so ticket 368 points it to `access/identity/` and keeps the limit: only that folder picks a provider).

### 7. When it is applied

Not in the ticket of this ADR: it moves no code. [Code conventions](../../process/code-conventions.md) (Layout and Data access) states the new rule marked as pending until both tickets land, in this order:

1. Ticket 367: `packages/server` with the platform of point 1 and its dependency-cruiser rule.
2. Ticket 368: `identity/` to `access/identity/`, the shared repos to `_shared/_repo/`, and the removal of the exception in `scripts/conventions/` and in code conventions.

Ticket 364 follows both and closes when they are done.

## Consequences

- A module takes the server platform from `packages/` and its business from the core, and `use-cases/_shared/` stops mixing HTTP, providers, utilities, D1 clients and tests.
- The rule for repos is the same at every level: a `.repo.ts` is in `<something>/_repo/`, never beside its capability.
- The moves mean many changed imports (about 54 files of `_shared/` with their tests and about 94 that import them), split in two tickets to stay under 100 reviewable files per PR ([cycle](../../process/cycle.md#flow-by-size)).
- Until both tickets land, the repo has two states: the decision is written and the code is the old one. The marks in code conventions say which is which, and the Updates name the points that change.

## Updates

- 2026-12-10 (the person, ticket 367): point 7 is applied in three tickets, not two. Moving all of point 1 at once passed 100 reviewable files ([cycle](../../process/cycle.md#flow-by-size)), and `create-app`, `api-behaviour`, `problem-json`, `env.ts`, `client-version/` and `testing/` import the core, which point 1.4 forbids without seams this ADR did not decide. Ticket 367 creates `packages/server` and moves only what imports no module: `crypto/` (with `ids/uuid`), `http/page-query` (was `pagination/`), `http/request-origin`, `http/cloudflare-request-origin` and the D1 clients in `db/`; the tests that check the platform against the core (`d1-global-db.int.test`, `core-prefix.int.test`) move to the core's `server/db/`. Ticket 393 moves the rest of point 1 after its own Update of this ADR, approved by the person, with those seams. Ticket 368 is unchanged.
- 2026-12-12 (the person, ticket 393): the seams that let `packages/server` take the rest of point 1 (`http/`, `env.ts`, `client-version/`, `error-tracking/`, `testing/`) and still import no module (point 1.4).
  - **a. `createApp` takes the core's routes and pages.** `createApp({ parseEnv, routes, pages })`, in `packages/server/src/http/`, installs the platform's middleware in today's order, then runs each function of `pages` and mounts the sub-app `routes`. `apps/api/src/index.ts` composes it with the core's `coreApi`, `mountProviderPages` and environment schema. Another module's routes are not passed here: the core mounts them under the company ([ADR-0089](0089-module-seams.md), point 1).
  - **b. The environment schema is split and composed.** `packages/server/src/env/` keeps the platform's variables (`APP_VERSION`, `APP_BUILD_DATE`, `MIN_CLIENT_VERSION`, `ENABLE_DEBUG_ERROR`, `GIT_SHA`, `SENTRY_DSN`), the bindings it reads and the generic `AppEnv`, which takes a module's parsed variables and bindings. The core's (`RATE_LIMIT_*`, `IDENTITY_PROVIDER` with `WORKOS_*`, `TENANT_ROUTING`, `PUBLIC_BASE_URL` and `TENANT_HOST_SUFFIX` with its rule) go in `modules/_core/src/server/use-cases/env.ts`, a root file beside `contract.ts`: it gathers the variables of every domain as `domain/errors.ts` gathers their codes, and it gives the core's `AppEnv`, which every router imports. The platform parses both schemas once per request and `c.var.env` holds both; a wrong variable on either side fails as it does today. The conventions rule that only the environment files read `c.env` (`rawEnvErrors`) also covers `packages/server/src/`, with the same limit. Discarded: one schema per domain, while `RATE_LIMIT_WINDOW_SECONDS` serves two domains.
  - **c. Errors.** `ProblemError` and `problemJson` take any string code and live in `packages/server/src/http/problem-json/problem-json.ts`; each domain's error class narrows it to its own codes, so the types stay as strict as now. The four `api.*` codes and `ERROR_REFERENCE` are answers of the platform that the clients read, so they go to a new pure package, `packages/protocol` (`@workampo/protocol`): what the Worker and its clients agree on over HTTP and no module owns. It has no I/O and no framework, like a module's `domain/`. The core's `domain/errors.ts` takes `API_ERROR_CODES` from there into its union. Discarded: the clients importing them from `@workampo/server`, a package named for where it runs; and leaving them in the core with a copy in the platform, two lists to keep equal.
  - **d. The `client-version` validators** (`isClientVersion`, `isBuildDate`, `isBelowMinimum`, `newVersionServed`, with their test) move from the core's `domain/_shared/client-version.ts` to `packages/protocol` as well: the platform's environment and headers and the web's version watch read the same file.
  - **e. The `Retry-After` of a 429 is the core's.** A middleware in `use-cases/_shared/rate-limit/`, which `contract.ts` mounts on the core's routes, adds it from the rate-limit window; the platform's response headers keep `Cache-Control` and `X-Content-Type-Options` and know nothing of windows. Discarded: an option of `createApp`, which would teach the platform about the rate limit.
  - **f. `testing/`.** The package's `testing/api-requests.ts` keeps what knows no module: `newEmail`, `newIp`, `postJson` with an optional cookie, and `expectProblem` (status, `application/problem+json` and code). What knows the session or the core's tables (`signIn`, `me`, `sessionToken`, `sessionCookie`, `countUsers`, and the check that a problem opens no session) goes to `use-cases/access/access.test-support.ts`, beside the domain that owns the session, so no test loses an assertion. `apps/api/test/api-requests.ts` takes the generic ones from the package and keeps its own `signIn`, `me` and `sessionToken`, since the core exports no test helper.
  - **The package's folders**: `http/` (with `client-version/` inside: the two version middlewares), `env/` (with `cloudflare-version`, the deploy metadata of the bindings, because `error-tracking/` reads it and a folder uses only the top-level files of another), `error-tracking/` and `testing/`. Point 1.1 reads with these paths; `packages/protocol` is the pure part of the platform, and from this Update on it counts in point 2.5 of [ADR-0079](0079-modules.md) next to `packages/server`; consolidating topic 5, «Módulos» (ADR-0001, 0079, 0089), is for the next ticket that touches ADR-0079, as the person decided for batch 2 of the consolidation (ticket 400).
