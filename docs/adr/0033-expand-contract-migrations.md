---
status: accepted
date: 2026-11-10
---

# ADR-0033: Expand/contract migrations

## Context

**Problem**: CI migrates and then deploys; during the deploy and in any rollback, the previous code runs against the new schema. A rollback does not revert the database.

## Decision

- **Pattern** (example: rename `name` → `display_name`), three tickets with their deploy:

| Step | Migration | Code | Rollback to the previous version |
|---|---|---|---|
| 1. Expand | Adds `display_name` nullable | Writes to both; reads `display_name ?? name`; batched backfill | ✅ |
| 2. Migrate | — | Reads and writes only `display_name` | ✅ |
| 3. Contract | Drops `name` | — | ✅ |

  Step 3 only when step 2 has survived in production at least one observation window without rollback.
- **Safe in one step**: create a table, add a nullable column or one with a default, create an index.
- **Requires several steps**: rename or drop a table or column, change a type, `NOT NULL` without a default, `UNIQUE` over existing data. In SQLite, changing a type or constraints rebuilds the table: it is a contract and on large tables it can hit D1's limits.
- **Migration of all databases in CI**: folders `packages/db/migrations/global/` and `packages/db/migrations/shard/` (the latter is applied to each shard); the list of databases comes from `d1_databases`; order global → shards one by one → deploy; if one fails, it stops and does not deploy; a failure midway leaves shards on different schemas without risk (they are expansions) and on retry wrangler skips what is already applied. Last resort: Time Travel (7 days Free / 30 Paid).
- **Rules that enforce it**:
  1. `pnpm db:lint-migrations` (inside `pnpm check`) fails on contractions unless there is a header `-- contract: #<issue of the Migrate step>`. Locally it only checks the headers; CI additionally checks that this issue is already in production and that its observation window has passed.
  2. Applied migrations are not edited: CI compares with `master`.
  3. **Backward-compatibility test** in PRs with migrations: the new ones are applied and the integration tests of the previous `master` commit are run.
  4. Backfills are separate, with the rules of [ADR-0044](0044-migrations-reference-data-seeds-and-backfills.md).
  5. When the Expand ticket is closed, the orchestrator opens the linked Migrate and Contract tickets.
  6. Migrations always in sequence in `tasks.md`; critical zone (test designer and security reviewer mandatory).

## Updates

- 2026-12-01 (the person, ticket 224): one documented exception, the rename of the core's tables to `core_…` ([ADR-0079](archive/0079-modules.md), ticket 226): during that one deploy window the previous version still reads the old names. Accepted because there are no customers yet; after it, this ADR applies strictly.
- 2026-12-03 (the person, ticket 138): rules 1 to 3 exist, as described in the [migrations procedure](../procedures/db-migrations.md). The folders are `global.d1/` and `shard.d1/`, and each migration touches one table. Rule 1: `pnpm db:lint-migrations`, in `pnpm check`. Rule 2 and the CI half of rule 1: `pnpm check:pr`, where "in production with its observation window passed" means the Migrate issue is closed as completed by the project (the observation window, `pnpm work close` or the person). Rule 3: `pnpm db:backward-compat`, in `check:ci`, runs the base's D1 suites. An exception of this list is granted here by the marker `ADR-0033 exception: ticket N`, and its migrations carry `-- contract: ADR-0033 exception`: the lint accepts them, `check:pr` also requires the PR's own ticket and the marker already on `master`, and the backward-compatibility test skips them. In force: `ADR-0033 exception: ticket 226`. The marker stays after that ticket: the lint reads every migration again. `check-pr` is a required check of `master` beside `check` (`.github/rulesets/master-checks.json`), so rule 2 cannot be merged past. core and api depend on `@workampo/db`, so `turbo --affected` reruns their D1 suites when only a migration changes.

## Consequences

See Decision.

## More information

Related: [ADR-0044](0044-migrations-reference-data-seeds-and-backfills.md).
