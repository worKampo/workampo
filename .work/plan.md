PRD #379 · Ticket #367 · Branch: feature/367-packages-server-con-la-plataforma-del

Scope after the cut approved by the person on 2026-12-10: move to `packages/server` only what does not import the core; the rest goes to #393, with seams and an Update of ADR-0090.

## Seams and sharing

No provider, adapter, domain rule, text or `app/use-cases` code changes. The ticket moves code and changes imports; behaviour does not change.

**The package.** `packages/server` (`@workampo/server`), private, `type: module`:

```text
packages/server/
  package.json        exports "./*": "./src/*.ts"; deps drizzle-orm, hono, zod (same versions as modules/_core)
  tsconfig.json       extends tsconfig.base.json; types @cloudflare/workers-types, @cloudflare/vitest-plugin/types
  vitest.config.ts    two projects: "server" (node) for *.test.ts, "server-workers" (cloudflareTest, its own
                      miniflare D1 bindings DB_GLOBAL and DB_SHARD_1, no wrangler file of apps/) for *.int.test.ts
  test/env.d.ts       declares the two test bindings in Cloudflare.Env, so the package never includes
                      apps/api/worker-configuration.d.ts
  src/
    http/    request-origin, cloudflare-request-origin, page-query (+ test)
    db/      d1-global-db, d1-shard-db (+ int test), unique-violation-error, global-db-env
    crypto/  random-token, sha256-hex, error-reference (+ test), uuid (+ test)
```

- Imports from the core read `@workampo/server/<family>/<file>`, e.g. `@workampo/server/db/d1-global-db`. One wildcard export keeps `package.json` short; a family has no barrel file.
- `modules/_core/package.json` gains `"@workampo/server": "workspace:*"`. `apps/api` imports none of the moved files, so it does not need it.
- `packages-not-from-modules` (dependency-cruiser) already makes any import from `packages/server` into `modules/` fail. The ticket proves it once, in Verify, with a throwaway import (not committed).

**Tests that check the platform against the core stay in the core.**

- `db/d1-global-db.int.test.ts` (inserts into the core's `users`) and `db/core-prefix.int.test.ts` (the core's `core_` prefix) move to `modules/_core/src/server/db/`, beside the schema they test. In `modules/_core/vitest.config.ts`, the `core` (jsdom) project excludes `src/server/db/**/*.int.test.ts` and the `core-api` project includes it.
- `crypto/error-reference.test.ts` moves with its code; the R1 test checks the format against a literal `XXXX-XXXX` Crockford regex in the test. The contract with the domain's `ERROR_REFERENCE` is still proven in the core by `http/api-behaviour.test.ts` and in `apps/api/src/index.errors.int.test.ts`, which stay.
- `d1-shard-db.int.test.ts` (`@id:companies-90-1`, `@id:companies-90-12`) moves with its code: it creates its own table and needs only the two bindings. The examples check greps `packages/`, so the `@id`s still have their test.

**Rules that name a moved path** (ADR-0090 point 6), with the same limit:

- `.dependency-cruiser.cjs`: `provider-in-the-name` (`to`: the `d1-` clients) and `database-seam` (`to` and `pathNot`: what logic may know of the database, the `-error.ts` files and `global-db-env.ts`) point to `^packages/server/src/db/`. `database-seam`'s `from.pathNot` no longer needs `_shared/db/`, since `from` covers only apps and use-cases.
- `scripts/conventions/api-rules.mjs`: `databaseTypeErrors` exempts `^packages/server/src/db/` instead of `_shared/db/` (`_shared/rate-limit/` stays exempt), and its message names `@workampo/server/db/global-db-env`. `databaseBindingErrors` keeps its `_shared/db/` exemption only while a file lives there; it lives nowhere after the move, so it is removed.
- `scripts/conventions/structure-rules.mjs`: `packages/server` joins `OWN_LAYOUT`. Its `src/` is families, not domains (ADR-0090 point 1.6), as in `packages/ui`.
- `docs/procedures/critical-paths.md`: `packages/server/src/db/d1-shard-db.ts` replaces the old path. `_shared/http/create-app.ts` keeps its path until #393.

**Docs.**

- `docs/process/code-conventions.md`: the "Pending" mark of line 15 says that 367 has landed (`crypto/` with `uuid`, `page-query`, `request-origin`, `cloudflare-request-origin` and the D1 clients) and that #393 is pending for the rest. "Data access" and "IDs" name the new paths.
- `docs/adr/0090-...md`: a dated Update of point 7 records the cut (the person, 2026-12-10): ticket 367 moves what does not import the core, and #393 moves the rest after an Update with its seams.

## Data model

No change. The schema stays in `modules/_core/src/server/db/schema/`, and migrations stay in `packages/db`.

## API contracts

No change.

## Migrations

None.

## Flags

None.

## Analytics events

None.

## Risks

- **A critical path changes path** (`d1-shard-db.ts`, isolation). Mitigation: a byte-identical move (`git mv`, imports only), its int test moves with it, and `critical-paths.md` changes in the same commit. The security pass of the reviewer covers it.
- **The package's workers pool without the Worker's wrangler file.** If `cloudflareTest` needs a `main` or the bindings cannot be declared in `miniflare`, fallback: `d1-shard-db.int.test.ts` joins the other two in `modules/_core/src/server/db/`, recorded in "Decisions made".
- **Resolving `@workampo/server/*` in dependency-cruiser** (pnpm symlinks). The rules match real paths (`^packages/server/src/db/`), as they already do for `@workampo/core`. Verify runs `pnpm check`, whose architecture step shows it.
- **knip** may report the wildcard export or the new dependencies. Resolved inside the task that creates the package. No ignore is added without a reason in its comment.
- **PR size.** Estimate in `.work/tasks.md`: about 70 reviewable files.
