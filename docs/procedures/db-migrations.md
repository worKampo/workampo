# Procedure: database migrations

How a migration is written and what checks it. Why: [ADR-0033](../adr/0033-expand-contract-migrations.md) (expand/contract), [ADR-0044](../adr/0044-migrations-reference-data-seeds-and-backfills.md) (schema, reference data, seeds, backfills), [ADR-0097](../adr/0097-modules-code-and-seams.md) (one history per database).

## Writing one

```bash
pnpm db:migration:new --global|--shard [--data] <verb_object>
```

- Schema SQL comes from the Drizzle schema in each module's `src/server/db/schema/`, never by hand; `--data` gives an empty file for hand-written, idempotent reference data.
- Files land in `packages/db/migrations/global.d1/` or `shard.d1/`; the command adds the `-- ticket: #N` header from the branch.
- One table per migration. A change that needs two tables is two migrations.
- The history started again on 2026-12-31 (ticket 805): what came before is only in git.
- A `CHECK` is named after its table and column, `core_member_access_role_key`; `pnpm check:repo` rejects one that does not start with the name of its table.
- A migration on `master` is never edited, deleted or renamed: a fix is a new migration. The one way out is [starting again](#starting-the-history-again).

## Headers

Comment lines at the top of the file, before the first statement:

| Header | When |
|---|---|
| `-- ticket: #N` | Always, first line |
| `-- contract: #M` | The migration contracts (drops or renames a table or column, rebuilds a table, adds a unique index to an existing table); `#M` is the issue of its Migrate step |
| `-- contract: ADR-0033 exception` | A contraction ADR-0033 accepts as an exception: valid only on the branch of ticket `N` of this file, and while the "Updates" of ADR-0033 on `master` carry the marker `ADR-0033 exception: ticket N`; the marker stays while the migration is in the repo, because the lint reads every migration again. None is in force |

A `-- contract:` header on a migration that does not contract is an error too.

## Checks

| Check | Where | Fails when |
|---|---|---|
| `pnpm db:lint-migrations` | `pnpm check:repo`, local and CI | A missing header, two tables in one migration, a contraction without `-- contract:`, a `-- contract:` with no contraction, an exception ADR-0033 does not grant. Comments and string literals are not read as statements |
| Migrations | `pnpm check:pr`, CI | The PR edits, deletes or renames a `.sql` already on `master` without a [restart](#starting-the-history-again) granted to its ticket; the issue of `-- contract: #M` is not closed as completed by the project (`pnpm go`, the deploy, the observation window or the person); an exception on another ticket's branch, or not granted by `master`'s ADR-0033 |
| `pnpm db:backward-compat` | `pnpm check:ci`, only when the PR adds migrations | The base's D1 suites (`core-api` of `@workampo/core`, and `@workampo/api`) fail against the PR's migrations. A granted exception on its own ticket's branch (read from the base's ADR-0033) skips it with a notice, only when every new migration has it; a mix fails. A granted restart skips it with a notice too |

The backward-compatibility test checks out the merge base in a temporary git worktree, copies the PR's `packages/db/migrations/` into it, installs and runs those suites with Vitest directly (turbo would replay its cache: the migrations are no input of the tests). The base's `it.fails` and `test.fails` tests under `modules/` and `apps/` run as `skip`: they are red tests of code the base does not have yet (PR #605). It needs `origin/master`; CI checks out the full history.

## Starting the history again

Only while there are no customers (`customers: false` in `project.yaml` on `master`), and only the ticket `N` that the "Updates" of ADR-0033 on `master` name with the marker `ADR-0033 restart: ticket N`.

- Its PR may delete and rename the migrations and add new ones, but never edit one under its name: what is written again takes a new name. A database is known to be of the old history because it has applied a migration that is not in the repo; one that applied the edited file would not notice, so the check refuses it.
- Deploying it deletes everything in that environment and rebuilds it: [deploy runbook](../runbooks/deploy.md#rebuilding-the-databases).
- In local, `pnpm dev` and the browser journeys do the same with their own data, without `--fresh`, and say so in one line. This also happens when the data comes from another branch with migrations this one does not have.
