# Critical paths

Paths of the critical zones of [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), in the two levels of [ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md). The Size check of `pnpm check:pr` applies them ([traceability](traceability.md#ci-checks)):

- **Level 1**, the critical product (session, isolation, migrations, billing, secrets): a PR whose diff touches one needs `size:L` on its issue; the check fails otherwise. In the no-customers mode (`work.noCustomers` is `true` in `project.yaml` at the merge base and at the head) the check passes it under any size with a warning that the reviewer's security pass is needed and the person merges; a PR cannot turn the mode on for itself. `pnpm work merge` never merges it: the person does ([work](work.md#merge)).
- **Level 2**, the harness and the infrastructure: any size; the check passes and warns that the reviewer's security pass is needed.

A critical file does not count only when its whole content at the merge base and at the head (empty where the file does not exist, so an added, renamed or deleted file compares with nothing) is the same once the comments, blank lines and spacing of its language are dropped (in JS and TS the printed code is compared too, so a line break that changes the code counts, and a directive comment, `@__`, `#__`, `@ts-`, `@jsx`, `biome-ignore`, `eslint-`, `vite-ignore`, `webpackIgnore`, `@vite` or a triple-slash `/// <reference …>` or `/// <amd-…>`, counts when added, removed or moved; globs match ignoring case): in JS, TS and JSONC as TypeScript's parser reads them (a `//` or `*` inside a template, a regular expression or JSX text is code, and so is a `#!` line), and likewise in JSON, where any comment counts; in SQL, `--` to the end of the line and `/* */` outside quotes (`'…'`, `"…"`, `` `…` ``, `[…]`), and spacing only outside them. A file that does not parse or cannot be read, and a file of any other extension, YAML and shell among them, always counts.

## Format

Each line is `- ` followed by one glob in backticks, then, optionally, a tag, then a dash and the reason. The check reads only those lines, with Node's `path.matchesGlob`, and gives each the level of the `## Level N` heading above it; a line under any other heading is level 1. A file that matches both levels is level 1. An entry that names one script file also covers that file's stem with the other script extensions (`.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.mjs`, `.cts`, `.cjs`, `.json`) and the stem with no extension, and an `index` script in a folder of that name. A level 1 entry may carry a second backticked tag right after its glob, which changes only that entry and only in the no-customers mode: `no-customers: level 2` makes it count at level 2; `no-customers: level 2 if additive` does so only for an additive piece of a migration, decided by reading the SQL (level 1 when in doubt): an added `.sql` file whose every statement (comments dropped, cut at each `;` outside quotes) adds without putting a new rule on a table that already exists: an unconditional `CREATE TABLE` (not `IF NOT EXISTS`, which may meet an existing table) whose references point to a parent's `id` or to a table the same file creates; on a table the same file creates, any `CREATE [UNIQUE] INDEX`; on any other table, a non-unique `CREATE INDEX` over plain columns (no expression, `WHERE` nor `COLLATE`) or an `ALTER TABLE … ADD [COLUMN]` with no `CHECK`, no generated column and references only to a parent's `id`; with at least one statement, no `BEGIN TRANSACTION` nor `COMMIT` anywhere in its text (wrangler rewrites those when it applies a migration locally), no `$`, `@`, `:`, `#`, `?` nor control character outside quotes and no NUL anywhere; or a `.json` file in a `meta/` folder (drizzle-kit's snapshots and journal, which wrangler never applies). Either must be a regular file in git, not a symlink nor a submodule. Any other text in that place is not a tag. A `.sql` file whose text holds `BEGIN TRANSACTION` or `COMMIT` anywhere is never a comment-only change. A file that matches several entries takes the strictest level. Add the path when the code lands, in the same PR. The code that reads this file: `scripts/lib/critical-paths.mjs`.

## Level 1

- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema and data migrations ([ADR-0033](../adr/0033-expand-contract-migrations.md)).
- `modules/_core/src/server/use-cases/access/identity/**` - identity providers and login (the session lives under `modules/_core/src/server/use-cases/access/**`).
- `modules/_core/src/server/use-cases/_shared/rate-limit/**` - limits on sign-in codes and attempts and on company creation.
- `modules/_core/src/server/use-cases/_shared/tenancy/**` - tenant resolution, the base of isolation.
- `modules/_core/src/server/use-cases/_shared/_repo/**` - the shard client (`core_shards`) and the rate-limit counters, which isolation and the limits are built on.
- `modules/_core/src/server/use-cases/companies/require-member.middleware.ts` - the membership check on every company route (isolation).
- `modules/_core/src/server/use-cases/companies/_repo/member.d1.repo.ts` - the one query that decides company access (isolation).
- `packages/server/src/http/create-app.ts` - the CSRF, body-limit and error chain in front of every route, then a module's pages and routes.
- `apps/api/src/index.ts` `no-customers: level 2` - composes the API: which environment parser, routes and pages go through that chain (the core's). Its level 2 is for mounting routes: the isolation suite proves membership only for the routes under `/api/t/:slug`, and does not see the Worker's `fetch` and `scheduled`, the environment parsing, the debug gate nor a router mounted elsewhere, so the reviewer's security pass reports a change to those as a level 1 finding and the person merges.
- `modules/_core/src/server/use-cases/companies/workspace/workspace.router.ts` - mounts every company route behind the membership check (isolation).
- `packages/server/src/db/d1-shard-db.ts` - the only reader of the shard bindings, fails closed on an unknown one (isolation).
- `apps/api/e2e/acceptance/isolation.e2e.ts` - the suite that proves a foreign session gets 404 on every company route.
- `modules/_core/src/domain/companies/**` - company creation rules.
- `modules/_core/src/domain/_shared/slug.ts` - tenant slug rules, which tenancy validates with.
- `modules/_core/src/domain/access/sign-in/return-to.ts` - the rule that keeps returnTo inside worKampo (open redirect).
- `modules/_core/src/server/use-cases/companies/selection/**` - my companies, filtered like `requireMember` (isolation).
- `modules/_core/src/server/use-cases/access/**` - tenant isolation, permissions and the session (the web's screens are not critical; the person, 2026-11-23).
- `modules/*/src/server/use-cases/billing/**` - billing.

## Level 2

- `scripts/github/app-token.mjs` - mints the agents' App token.
- `scripts/cloudflare/**` - provisions Cloudflare resources and secrets.
- `scripts/deploy/**` - deploys every Worker, with its migrations, version and minimum client version.
- `.github/workflows/**` - CI, deploy and the secrets they use.
- `.claude/hooks/**` - guards that protect secrets and acceptance tests.
- `apps/api/wrangler.jsonc` - bindings and environments.
