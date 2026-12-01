PRD: none · Ticket #225 · Branch: feature/225-mover-el-nucleo-a-modules-core-sin

## Seams and sharing

One new workspace package, `@workampo/core` in `modules/_core/` ([ADR-0079](../docs/adr/0079-modules.md)), with its layers as subpath exports (`@workampo/core/api/…`, `/client/…`, `/domain/…`, `/i18n/…`, `/db/…`, `/web/…`). `pnpm-workspace.yaml` adds `modules/*`. Every move is `git mv`, so history follows the files; only import specifiers, configs and docs links change.

### Move map

| From                                                                                                                                     | To                                         | Why                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/access/`, `companies/`                                                                                                     | `modules/_core/api/access/`, `companies/`  | The core's use cases                                                                                                                                                                                                                                           |
| `apps/api/src/_shared/` (http, db, identity, tenancy, crypto, rate-limit, pagination, ids, client-version, error-tracking, testing, env) | `modules/_core/api/_shared/`               | Platform services the core exposes to the modules; today only the core's use cases import them, and `_shared/` imports no use case                                                                                                                             |
| `apps/api/src/contract.ts`                                                                                                               | `modules/_core/api/contract.ts`            | The core's router type; the client reads it (today `app-core` imports it from `@workampo/api`)                                                                                                                                                                 |
| `apps/api/src/index.ts`, `index.int.test.ts`, `test/`, `e2e/`, configs                                                                   | stay in `apps/api/`                        | The app mounts the core and deploys                                                                                                                                                                                                                            |
| `apps/web/src/access/`, `companies/`                                                                                                     | `modules/_core/web/access/`, `companies/`  | The core's pages                                                                                                                                                                                                                                               |
| `apps/web/src/_shared/` (router, i18n, providers, new-version, system-pages, document-title, components, testing)                        | `modules/_core/web/_shared/`               | The core's pages import router, i18n, testing and document-title; `_shared/` imports no page                                                                                                                                                                   |
| `apps/web/src/main.tsx`, `route-tree.ts`, `public/`, `index.html`, `e2e/`, configs                                                       | stay in `apps/web/`                        | The app mounts and builds                                                                                                                                                                                                                                      |
| `packages/app-core/src/`                                                                                                                 | `modules/_core/client/`                    | ADR-0079 2.2; `packages/app-core` is removed                                                                                                                                                                                                                   |
| `packages/domain/src/` except `_shared/avatar*`                                                                                          | `modules/_core/domain/`                    | The core's rules; `packages/domain` is removed                                                                                                                                                                                                                 |
| `packages/domain/src/_shared/avatar*`                                                                                                    | `packages/ui/src/content/avatar-initials*` | Only `packages/ui` uses it, and it has no business: a package may not import a module                                                                                                                                                                          |
| `packages/i18n/src/locales/`, `resources`, `load-namespace`, `i18next.d.ts`, the error-texts test                                        | `modules/_core/i18n/`                      | The core's texts (ADR-0079 2.5); the loader imports the files beside it, so it goes with them                                                                                                                                                                  |
| `packages/i18n/src/` rest (`LANGUAGES`, `LANGUAGE_NAMES`, `resolve-language`)                                                            | stays                                      | The engine, with no texts                                                                                                                                                                                                                                      |
| `packages/db/schema/`                                                                                                                    | `modules/_core/db/schema/`                 | The core's tables                                                                                                                                                                                                                                              |
| `packages/db/migrations/`, `seed/`, `backfills/`, `drizzle.config.ts`, scripts                                                           | stay in `packages/db/`                     | One migration history per database (ADR-0079 3), and the seeds are data of that history (the protected acceptance files cite `packages/db/seed`); `drizzle.config.ts` points to the core's schema. The critical path `packages/db/migrations/**` does not move |
| `docs/domains/`                                                                                                                          | `modules/_core/docs/`                      | ADR-0079 2.6; `pnpm work pr` (`SPECS_DIR`), `specs:ids`, the examples and temporaries checks and the conventions read the new folder; the acceptance-order check treats a module's `docs/` like `docs/`                                                        |
| `apps/*/e2e/`                                                                                                                            | stay                                       | Acceptance scenarios are protected (`/reopen-acceptance`) and ADR-0076 keeps E2E per app; only their import paths change, if any                                                                                                                               |

## Data model

None. No table, column or migration changes.

## API contracts

None. Same routes, bodies and errors; `AppType` is the same type from its new place.

## Migrations

None. `packages/db/migrations/` keeps its files and paths.

## Flags

None.

## Analytics events

None.

## Risks

- **Imports missed by the move.** Mitigation: a script rewrites the specifiers per the map, then `pnpm check` (typecheck, tests, knip, dependency-cruiser) must be green; the build and E2E run in CI.
- **Rules between layers.** dependency-cruiser gets the ADR-0079 rules: `packages/**` never imports `modules/**`; a module imports only `packages/` and the public part of `_core`; inside a module `client/` never imports `api/` or `db/`; `apps/**` imports modules, never the reverse.
- **Critical paths change name.** `docs/procedures/critical-paths.md` moves with the files (tenancy, identity, rate-limit, access, isolation routes), so CI still forces `size:L` on them. Checked by the security reviewer.
- **Workers bundle.** `apps/api` builds from `modules/_core/api`; the bundle size check and `no-fake-provider.mjs` keep running on `apps/api/dist`.
- **Memory.** `pnpm check` runs many times: no other heavy sessions while the waves run.
- **Test names and `@id`s do not change**, so living specs keep pointing at the same tests; `specs:ids` and the "Verification" comment read the new paths.
