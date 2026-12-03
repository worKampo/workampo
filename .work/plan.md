Ticket #138 · Branch: feature/138-comprobaciones-de-migraciones-que

## Seams and sharing

No provider, no domain rule, no texts. Three Node scripts beside the ones they join:

- `scripts/db/lint-migrations.mjs`: pure `lintMigrations(migrations, adr0033)` over `{ kind, file, text }` in file order per database, plus a CLI that reads `packages/db/migrations/{global,shard}.d1/*.sql` and `docs/adr/0033-expand-contract-migrations.md`. Joins `check:repo`, so `pnpm check` and `check:ci` run it; `pnpm db:lint-migrations` runs it alone.
- `scripts/checks/migrations.mjs`: one more module of `check:pr` (`CHECKS` in `pr.mjs`), reading `ctx.nameStatus()`, `ctx.showFile()` and `gh`.
- `scripts/db/backward-compat.mjs`: appended to `check:ci` only. Pure parts (which files are new, whether one carries the exception) tested; the git worktree and the test run go through an injectable runner like `migration-new.mjs`.

## Data model

None.

## API contracts

None. Headers of a migration file, read by the lint:

- `-- ticket: #N`: first line, always.
- `-- contract: #M`: M is the issue of the Migrate step.
- `-- contract: ADR-0033 exception`: valid only when a line of ADR-0033's "Updates" names `ticket N` (N from the same file's `-- ticket:`).

## Migrations

None written. Rules the lint applies to every `.sql`:

- One table per migration: every table a statement names (`CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, `CREATE [UNIQUE] INDEX … ON`, `DROP INDEX` excluded, `INSERT INTO`, `UPDATE`, `DELETE FROM`) is the same one; Drizzle's rebuild table `__new_<t>` counts as `<t>`.
- Contraction: `DROP TABLE`, `DROP COLUMN`, `RENAME`, a `__new_` rebuild, or `CREATE UNIQUE INDEX` on a table not created in the same file. It needs a `-- contract:` header; a `-- contract:` header on a migration with no contraction is an error too.

`check:pr` adds what needs the base and GitHub:

- An `M`, `D` or `R` of a `.sql` under `packages/db/migrations/` fails (`meta/` excluded).
- An added `.sql` with `-- contract: #M` fails unless issue M is closed as completed (the observation window, or `pnpm work close` after a false alarm, closes it that way).

Backward compatibility, in `check:ci`: base = `git merge-base origin/master HEAD`; no added `.sql` → skip; any added `.sql` with the exception header → skip with a notice; else a detached worktree of the base in the temp dir, the HEAD's `packages/db/migrations/` copied over it, `pnpm install --frozen-lockfile --prefer-offline`, `pnpm turbo run test --filter=@workampo/core --filter=@workampo/api`, worktree removed in `finally`.

## Flags

None.

## Analytics events

None.

## Risks

- The lint rejects a valid migration of tomorrow (false positive): the error names the rule and the header that unblocks it; the procedure documents it.
- Today's 15 migrations must pass: the lint's test runs on fixtures, and `pnpm check` runs it on the real files.
- The compat test adds minutes to PRs with migrations and depends on `origin/master` existing: CI's checkout has `fetch-depth: 0`; without the ref the script fails loudly instead of skipping.
- i#226 skips the compat test through the exception header: that is the risk ADR-0033's update accepted.
