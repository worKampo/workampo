# Procedure: backfills

Fill or transform existing data in batches, any environment, production included. Why: [ADR-0044](../adr/0044-migrations-reference-data-seeds-and-backfills.md), [ADR-0033](../adr/0033-expand-contract-migrations.md).

## Writing one

A module in `packages/db/backfills/<date>-<table>-<change>.ts` (or `.mjs`; `2026-12-19-companies-alt-key`), first line `// ticket: #N`:

```ts
import { sqlLiteral } from '../../../scripts/db/d1.mjs'

export const description = 'Fill members.email_normalized'
export const database = 'shard' // or 'global'; shard runs on every DB_SHARD_<n>

// At most `limit` rows with an `id`, ordered by id, after `after` (a SQL literal, NULL on the first batch).
export function select(limit: number, after: string) {
  return `SELECT id, email FROM core_members WHERE email_normalized IS NULL AND (${after} IS NULL OR id > ${after}) ORDER BY id LIMIT ${limit}`
}

export function apply(rows: { id: string; email: string }[]) {
  return rows.map((r) => `UPDATE core_members SET email_normalized = ${sqlLiteral(r.email.toLowerCase())} WHERE id = ${sqlLiteral(r.id)}`)
}
```

- Idempotent: running it twice changes nothing the second time (filter on what is still to do).
- Order: a backfill that needs the data another one writes says so in its header comment, and runs after it. Backfills of one change that run as a set list the whole order in each header, e.g. the five of 2026-12-19: `users-alt-key`, `companies-alt-key`, `members-to-memberships`, `members-to-shards`, `memberships-main-role`.
- A data migration that copies rows the previous version of the Worker still writes gets a backfill with the same copy, so the rows written between the migration and the deploy (or during a rollback) are copied by a rerun: `packages/db/backfills/2026-12-19-members-to-memberships.mjs` repeats migration `global.d1/0025`.
- Every value from a row goes through `sqlLiteral`.
- Mind D1 Free limits: 100,000 rows written per day across the account.
- A runnable example: `scripts/db/fixtures/example-backfill.mjs`, used by `scripts/db/backfill/backfill.test.mjs`.

### Reading one database and writing another

An optional `export const source = 'global' // or 'shard'` names where `select` reads; `database` still names where `apply` writes. Without it, `select` reads the database it writes. Rows cross over through the statements of `apply`, so every value goes through `sqlLiteral` as usual.

- `source` global, `database` shard: the one `DB_GLOBAL` feeds each `DB_SHARD_<n>`, one run per shard.
- `source` shard, `database` global: each `DB_SHARD_<n>` feeds the one `DB_GLOBAL`, one run per shard; the summary adds them up under `DB_GLOBAL`.
- `select(limit, after, binding)` gets as third argument the binding name of the pair's shard (the target's when the target is a shard, the source's when only the source is one), so a select on `DB_GLOBAL` keeps the rows of that shard: `JOIN core_shards s ON s.id = c.shard_id WHERE s.binding_name = ${sqlLiteral(binding)}`.
- The cursor belongs to the source of each run, so `--after` needs a single run.
- `select` cannot filter on what the target still lacks: `apply` does (`ON CONFLICT DO NOTHING`, `WHERE … IS NULL`), so a rerun selects again but writes nothing.
- Examples: `packages/db/backfills/2026-12-19-members-to-shards.mjs` (global to shards) and `2026-12-19-memberships-main-role.mjs` (shards to global).

## Running

```sh
pnpm db:backfill <name> [--env local|stg|prod] [--batch N] [--after <id>] [--dry-run]
```

- `local` (the default) runs against the local databases with `--local`.
- `stg` and `prod` run only inside GitHub Actions; elsewhere the command refuses.
- `--dry-run` runs the selects and prints the statements without writing.
- After each batch it prints the cursor (last `id`). `--after <id>` resumes from it; it needs a single database, so on several shards rerun from the start (the backfill is idempotent).
- `--batch` defaults to 100. The statements of a batch go in as few `--command` calls as fit about 24,000 characters (Windows caps a command line at 32,767), a statement never split.

## Remote: `backfill` workflow

Actions → `backfill` → Run workflow with `name` and `environment` (`stg` or `prod`).

1. Try it on `stg` first.
2. `prod` waits for the person's approval on the `prod` Environment.
3. It shares the `deploy-<env>` concurrency group, so it never overlaps a deploy. A run that waits in the group is queued (`queue: max`, up to 100) and never cancelled by a newer one.
4. Copy the run's summary (environment, batches, rows per database) to the ticket's issue.

A cross-database backfill runs the same way: the workflow takes the backfill's name and reads `source` from the module, both databases of the chosen environment. Backfills that depend on each other are separate runs, one after the other once the previous run is green.

Staging can also start over with the `reset-stg` workflow ([seeds](seeds.md#staging-reset-stg-workflow)): it rebuilds the databases from the migrations and the seeds, which already hold the new data, so no backfill runs after it. It deletes the person's own-use data in staging.
