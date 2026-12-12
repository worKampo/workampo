---
status: accepted
date: 2026-12-01
related: [1, 5, 6, 9, 10, 33, 53, 54, 65, 72, 76, 78]
---

# ADR-0079: One product with modules

## Context

[ADR-0001](0001-generic-saas-base.md) made worKampo a base with no business logic, on which any business could be built later. The person decided (2026-11-28 to 2026-12-01) that the business logic of each line of work lives in the same product as **modules**, which a company turns on or off. Moving the code now, with one module (the core) and no customers, costs a single move ticket; doing it with several modules and real data would cost far more. The free-plan limits ([ADR-0065](0065-zero-spend-and-free-tier-limits.md)) still apply: no new databases or Workers while they fit.

## Decision

### 1. Product

1. **One brand, one sign-in, one shell.** A module is a part of the single product, never a product of its own: the word is "module".
2. **Routes carry the module** after the company: `/c/{slug}/{module}/…` in the web and `/api/t/{slug}/{module}/…` in the API. The core keeps today's paths, with no module segment, so its routes do not change ([ADR-0078](0078-api-urls-contracts-and-behaviour.md), rule 1 of URLs). So the two spaces never meet, a module's id may not be one of the core's first segments (`members`, `units`, `settings`…): the module registry fails at startup, and in its test, on a clash.
3. **A company turns modules on or off**; the core is always on. Inside a module, its features work as flags per company (`<module>.<feature>`). Two kinds of flags share the mechanism and stay apart: *contracted* (what the company has, for as long as its plan) and *release* (temporary, to try something with a few companies or to turn it off if it fails).
4. **One check decides**: an action is allowed when its module is on, its feature is on and the member's role allows it. It is a pure function in `packages/domain`, like `can()` ([ADR-0072](0072-organization-units-and-scoped-roles.md)); the API decides and the interface only shows or hides.

### 2. Code and folders

1. **Each module is one workspace package in `modules/<id>/`**: `modules/` sits beside `apps/` and `packages/`. Not one package for everything (no boundaries) and not one per layer (too many packages to keep).
2. **Its layers are subpath exports** of that package: `api/`, `client/`, `domain/`, `i18n/`, `db/` and `docs/`, and `web/`, `bo/`, `mobile/` or `sites/` only when the module adds something to that app (`@workampo/<id>/api`, `@workampo/<id>/client`…). `client/` is the client side without interface that the web, the backoffice and the mobile app share: the typed API client, the query hooks and keys, and the form schemas (today's `packages/app-core`).
3. **The core is a module too, in `modules/_core/`.** The `_` says it is what every module shares, not one more of them, as `_shared/` does in [code conventions](../process/code-conventions.md). Its id is `core`, its package `@workampo/core`, its prefixes `core_` and `core.`. A module's id comes from its `module.ts`, never from its folder name.
4. **The apps stay thin**: `apps/api` and `apps/web` (later `apps/bo`, `apps/mobile`, `apps/sites`) mount the modules that are on (routes, menu sections, permissions and pages) and deploy.
5. **`packages/` keeps what has no business**: `ui` (the design system), the i18n engine (language resolution and loading of namespaces) and the test and configuration utilities. The texts move to the `i18n/` of their module.
6. **`docs/` keeps what is global**: ADRs, design, process, procedures and runbooks. The core's living specs move from `docs/domains/` to `modules/_core/docs/`.

### 3. Prefixes

| Where | How |
|---|---|
| Tables | `core_…` for the core, `<id>_…` for a module (`_…` is reserved by D1) |
| Migrations and seeds | Named with the module's prefix; one history per database |
| Permissions | `<module>.<resource>.<action>` (`core.members.invite`) |
| Features | `<module>.<feature>` |
| API and web routes | `/api/t/{slug}/<id>/…`, `/c/{slug}/<id>/…`; the core without a segment (1.2) |
| Menu | One section per module, declared by the module |
| Texts (i18n) | The core's namespaces without prefix (`common`, `access`, `companies`); a module's with its prefix and a hyphen (`<id>-<namespace>`), since i18next uses `:` |
| Query keys (`client/`) | Start with the module's id |
| Files (R2) and KV | Key with the module's prefix |
| Logs and Sentry | Tag `module` |
| E2E and isolation | One suite per module; the isolation suite covers every module's routes |
| GitHub labels | `module:<id>` beside `area:`; an issue without it is the core's. They arrive with the first module |

`DB_GLOBAL` and `DB_SHARD_n` keep their names: they say how the data is spread, and renaming them would touch `apps/api/wrangler.jsonc` for no technical gain.

### 4. Rules between modules

1. A module reads and writes only its own tables.
2. It uses the core only through what the core exposes, never by reading the core's tables.
3. The core never reads a module's tables.
4. Modules do not read each other, except a **base module** they declare (`requires` in `module.ts`).
5. **Where something shared goes**:
   - **the core**: what a company of any line of work would use (people, units, roles, files, tags, contacts);
   - **a base module**: what several modules of one line of work share. It is a normal module with its own prefix; turning on a module turns on the base modules it declares, and a base module cannot be turned off while a module that needs it is on. It does not know who uses it. A base module depends only on the core, never on another base module, until a real case says otherwise;
   - **the module itself**: what only one module uses. It becomes a base module when a second module needs it.
6. **Two checks enforce rules 1 to 4.** dependency-cruiser checks the imports: a module imports only `packages/`, the public part of `modules/_core/` and the public part of the base modules it declares, so its queries can only use its own Drizzle tables; and inside a module `client/` never imports `api/` or `db/`. Imports cannot see raw SQL, so a check over each module's code fails on SQL that names a table with another module's prefix, or the core's.
7. **Roles are one per company and mix actions of any module**; the actions of a module that is off do not count.

### 5. Data

1. **No new databases** while the free plan allows (ADR-0065): a module's data lives in the current shards with its own tables, and its reference data shared by every company in `DB_GLOBAL`. A company's data always lives in its shard.
2. **A module's tables exist in every shard** (one migration history per database), empty where no company uses it. Turning a module off hides its routes, menu, permissions and texts; it does not drop tables.
3. **Ready to split later**: the core will record which modules each company has on and in which shard each module's data is. Moving a module to its own database is copying its prefixed tables and changing that pointer.
4. **The tables form a graph without cycles**, walked in order: the core, then each base module, then each module, from parent to child to create, copy or export; the reverse to delete. The order comes from the foreign keys of the Drizzle schema each module declares in its `module.ts`; only references across databases are declared by hand. A table may point only to its module's tables, the core's and those of the base modules it declares. A check fails on a cycle, on an undeclared prefixed table and on a reference to an undeclared module. Company deletion and export ([ADR-0027](0027-legal-and-data-protection.md)), moving a company between shards and test data use this order; deletion goes in batches, spread over time if needed ([ADR-0056](0056-async-work.md)).

### 6. When each part comes

1. **Now, with only the core**: the move to `modules/_core/` (one PR, a move with no change of behaviour), the `core_` prefix on the tables, and the module prefix on permissions and feature keys with the menu built from the sections each module declares. The permission prefix lands before any key is stored in a table, so ADR-0072's "a key is immutable" is kept.
2. **With the first module**: the registry of modules and features per company, `requireModule` after `requireMember` (404 when the module is off), the single check of 1.4, the `module:` labels, the per-module table registry and the private repository, before any code of a module enters the public one.
3. **With growth or real traffic**: Workers Paid, a database per module, and a Worker per module if the bundle asks for it.

## Updates

- 2026-12-02 (the person, ticket 235): a module's code lives in `src/`, grouped by where it runs: `domain/` and `i18n/` serve every layer; `server/use-cases/` (was `api/`) and `server/db/` (was `db/`) run only in the Worker; `app/use-cases/` (was `client/`) and `app/web/` (was `web/`) run only in the clients, and `bo/` or `mobile/` join `app/` when they arrive. Point 2's layer list reads with these paths. `use-cases/` on both sides gives the two halves of a use case one path. Inside a module the layers import each other through its private `#` aliases in `package.json` (`#domain`, `#i18n`, `#server`, `#app`); its `exports` are its public surface toward the apps and the other modules (point 4.2), each key the file's path under `src/`. Migrations and seeds stay as decided.
- 2026-12-02 (the person, ticket 236): one ADR list for every module, no folder per module. An ADR about a module says so with `module: <id>` in its frontmatter, and the index groups those under `## Module <id>` ([ADR index](README.md)).
- 2026-12-10 (the person, ticket 330): the seams of a module over the core (routes, pages, texts, settings, audit events, notification types, deletion and export, unit kinds, permissions and the Home card) are decided in [ADR-0089](0089-module-seams.md): a module declares them in its `module.ts` and the core applies them. Its permissions are declared by the module and applied by the core, and a module writes no row of the core. The Drizzle schema each module declares for the table graph (point 5.4) is the export of its `server/` entry, so that `module.ts` stays plain data. Point 6.2 builds them with the first module; the E2E of each module go in `modules/<id>/e2e/` ([ADR-0076](0076-test-placement-after-the-reorganisation.md), Updates).
- 2026-12-10 (the person, ticket 366): point 2.5 reads: `packages/` also keeps the technical platform of the server, `packages/server` (`@workampo/server`): HTTP, environment, error tracking, `crypto/`, `ids/`, `pagination/`, the D1 clients and the server test helpers, which a module takes from there and not from the core; it imports no module. The core keeps its business and its data, and the login provider moves to `access/identity/`. [ADR-0090](0090-server-platform-package-and-shared-repos.md), applied by tickets 367 and 368.
- 2026-12-12 (the person, ticket 393): point 2.5 also counts `packages/protocol` (`@workampo/protocol`), the pure part of the platform: what the Worker and its clients agree on over HTTP and no module owns (the platform's `api.*` error codes, the format of the error reference, the formats of the version headers). It has no I/O and no framework, imports no module, and both `packages/server` and every module's layers may import it. [ADR-0090](0090-server-platform-package-and-shared-repos.md), Updates of 2026-12-12.

## Consequences

- One move ticket now instead of a larger migration later; every ticket after it writes its code in its module.
- The core keeps no business logic, as ADR-0001 decided; the business logic of each line of work lives in its module. ADR-0001 is partly replaced: a module does implement a business.
- Each module's tables, permissions and texts can be found by their prefix, and the dependency rules make a module removable without touching the others.
- More packages and one more folder level; the agents' path checks (`docs/procedures/critical-paths.md`, `AGENTS.md`) follow the move.
- Renaming the core's tables needs a documented exception to ADR-0033 during one deploy window, accepted because there are no customers yet; after it, ADR-0033 applies strictly.
