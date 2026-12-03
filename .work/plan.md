PRD — · Ticket #226 · Branch: feature/226-prefijo-core-en-las-tablas-del-nucleo

## Seams and sharing

None: no provider, domain rule, text or app use case changes. Only SQL names: the TypeScript exports of the schema (`users`, `units`…) keep their names, and production code goes through Drizzle.

## Data model

The 12 tables of the core get `core_` ([ADR-0079](../docs/adr/0079-modules.md)): global `users`, `identities`, `sessions`, `rate_limit_counters`, `shards`, `companies`, `members`, `company_contacts`, `company_creation_requests`; shard `units`, `assignments`, `company_profiles`. Indexes follow ([code conventions](../docs/process/code-conventions.md): `idx_<table>__<columns>`, `uq_<table>__<columns>`), so `uq_users__email` becomes `uq_core_users__email`. `CHECK` names stay (`identities_provider`…): renaming them needs a table rebuild, and no convention ties them to the table. `DB_GLOBAL` and `DB_SHARD_n` keep their names.

## API contracts

None.

## Migrations

- One migration per table (the lint's rule), each with `-- ticket: #226` and `-- contract: ADR-0033 exception`: `ALTER TABLE x RENAME TO core_x`, then each index dropped and created again with the new name. SQLite rewrites the other tables' foreign keys, the table-qualified `CHECK` and the indexes' target (checked with SQLite 3.50: constraints still enforced after the rename).
- Irreversible in practice: a contract step, granted by the person as the ADR-0033 exception of ticket 226 (2026-12-01; marker on `master` since 2026-12-03). The deploy window is accepted: the previous Worker reads the old names until the new one is live.
- Drizzle cannot generate a rename without a TTY (it asks "create or rename"). Each migration starts with `pnpm db:migration:new --global|--shard --data rename_x_to_core_x` (journal, header, snapshot copy), the rename SQL is written by hand, and a scratch script rewrites each snapshot with the tables renamed so far. Proof that SQL, snapshots and schema agree: the last snapshot equals `generateSQLiteDrizzleJson` of the schema (drizzle-kit API, no prompt) except ids; `drizzle-kit generate` afterwards finds no changes; every integration test runs on databases built by the migrations; a new test reads `sqlite_master` of both databases.
- Backward compatibility: every new migration carries the exception, so `db:backward-compat` skips with a notice and `check:pr` checks the base's marker and the branch's ticket.

## Flags

None.

## Analytics events

None.

## Risks

- Raw SQL that still names an old table (integration tests, test support, seeds, the acceptance E2E, the backfill example): the integration tests and E2E fail on it; a grep over the repo after each wave.
- Local data of `pnpm work verify --keep-data` migrates as staging and production will; `--fresh-data` runs the seeds again.
- Staging shows the deploy window first; production follows with the smoke and the observation window.
