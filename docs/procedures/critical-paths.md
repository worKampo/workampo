# Critical paths

Paths of the critical zones of [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), in the two levels of [ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md). The Size check of `pnpm check:pr` applies them ([traceability](traceability.md#ci-checks)):

- **Level 1**, the critical product (session, isolation, migrations, billing, secrets): a PR whose diff touches one needs `size:L` on its issue; the check fails otherwise. In the no-customers mode (`work.noCustomers` is `true` in `project.yaml` at the merge base and at the head) the check passes it under any size with a warning that the reviewer's security pass is needed and the person merges; a PR cannot turn the mode on for itself. `pnpm work merge` never merges it: the person does ([work](work.md#merge)).
- **Level 2**, the harness and the infrastructure: any size; the check passes and warns that the reviewer's security pass is needed.

A critical file does not count only when its whole content at the merge base and at the head (empty where the file does not exist, so an added, renamed or deleted file compares with nothing) is the same once the comments, blank lines and spacing of its language are dropped (in JS and TS the printed code is compared too, so a line break that changes the code counts, and a directive comment, `@__`, `#__`, `@ts-`, `@jsx`, `biome-ignore`, `eslint-`, `vite-ignore`, `webpackIgnore`, `@vite` or a triple-slash `/// <reference …>` or `/// <amd-…>`, counts when added, removed or moved; globs match ignoring case): in JS, TS and JSONC as TypeScript's parser reads them (a `//` or `*` inside a template, a regular expression or JSX text is code, and so is a `#!` line), and likewise in JSON, where any comment counts; in SQL, `--` to the end of the line and `/* */` outside quotes (`'…'`, `"…"`, `` `…` ``, `[…]`), and spacing only outside them. A file that does not parse or cannot be read, and a file of any other extension, YAML and shell among them, always counts.

## Format

Each line is `- ` followed by one glob in backticks, then, optionally, a tag, then a dash and the reason. The check reads only those lines, with Node's `path.matchesGlob`, and gives each the level of the `## Level N` heading above it; a line under any other heading is level 1. A file that matches both levels is level 1. An entry that names one script file also covers that file's stem with the other script extensions (`.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.mjs`, `.cts`, `.cjs`, `.json`) and the stem with no extension, and an `index` script in a folder of that name. A level 1 entry may carry a second backticked tag right after its glob, which changes only that entry and only in the no-customers mode: `no-customers: level 2` makes it count at level 2, and only the file its glob names exactly (the stem siblings above keep the heading's level). `no-customers: level 2 if additive` makes it count at level 2 only for the pieces of an additive migration ([additive migrations](#additive-migrations)). Any other text in that place is not a tag. A `.sql` file whose text holds `BEGIN TRANSACTION` or `COMMIT` anywhere is never a comment-only change. A file that matches several entries takes the strictest level. Add the path when the code lands, in the same PR. The code that reads this file: `scripts/lib/critical-paths/critical-paths.mjs`.

## Additive migrations

In the no-customers mode, the entry tagged `no-customers: level 2 if additive` counts at level 2 for an additive migration ([ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md), Update of 2026-12-17). The SQL text is never read for it: SQLite decides (`scripts/lib/critical-paths/critical-paths-additive/critical-paths-additive.mjs`, called from `scripts/lib/critical-paths/critical-paths.migrations.mjs`).

- **The pieces.** A piece is a `.sql` the diff adds directly in a `packages/db/migrations/<name>.d1/` folder, as a regular file at the head (git mode `100644` or `100755`). A `meta/*.json` of drizzle-kit in that folder is a piece too, when it is regular, its folder's added migrations are additive and every `.sql` of the diff is additive. Nothing else under the entry is a piece: a `.sql` in a subfolder, a symlink or a submodule, any other file.
- **The diff.** A `.sql` deleted or changed anywhere in the diff leaves every piece at level 1: a rename shows as a deleted `.sql` and an added one.
- **The judgement.** The added migrations of one folder are judged together, all additive or none. An in-memory `node:sqlite` database first creates wrangler's `d1_migrations` table and runs the folder's migrations of the merge base in wrangler's order. Every base `.sql` must be a regular file and run without error, and every added migration's leading number must be greater than every base number, so the run order is the one a fresh database gets. It then runs each added migration's text alone, with no write to `d1_migrations` allowed, and the schema is judged on that run. A second database, built the same way, runs wrangler's whole query: the text followed by `INSERT INTO d1_migrations (name) values ('<file>')`. That row must land, so a tail a comment or a quote swallows is caught, and since the text alone never writes the ledger, the one insert there is wrangler's. A deny-by-default authorizer lets each migration do only these things in `main`: create tables and indexes, `ALTER TABLE`, SQLite's own writes to its schema, read, call `printf`, `substr` and `length` (what `ADD COLUMN` runs inside), and insert into, or reindex, what it creates (a name absent before it, any case, never a `sqlite_` table). Anything else fails the statement, a `CHECK` on an added column among it (SQLite checks it with a `PRAGMA`).
- **The schema.** After the run, every object that existed keeps its definition. A table may gain columns only at its end, its old columns unchanged; an added column is not generated, not part of a key and not `NOT NULL` without a default, and its default, as SQLite reports it, is absent, NULL or a plain literal (a foreign key column: absent or NULL). A new index on an old table is not unique, not partial and not on an expression. Every foreign key, of a new table or of an added column, points to a table that exists and has a declared primary key, and its columns (or the implicit key) are that key's, in order. No trigger or view is created.
- **In doubt, level 1.** These leave every piece at level 1: wrangler's transaction words (`BEGIN TRANSACTION`, `COMMIT`) in any case, a control character other than tab, LF and CR, a base that cannot be read or rebuilt, and an error or a check that cannot be made. With the mode off at the merge base or at the head, every migration is level 1.

## Level 1

- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema and data migrations ([ADR-0033](../adr/0033-expand-contract-migrations.md)); in the no-customers mode an additive migration counts at level 2 ([additive migrations](#additive-migrations)).
- `modules/_core/src/server/use-cases/access/identity/**` - identity providers and login (the session lives under `modules/_core/src/server/use-cases/access/**`).
- `modules/_core/src/server/use-cases/_shared/rate-limit/**` - limits on sign-in codes and attempts, on company creation and on the changes of a company.
- `modules/_core/src/server/use-cases/_shared/tenancy/**` - tenant resolution, the base of isolation.
- `modules/_core/src/server/use-cases/_shared/_repo/**` - the shard client (`core_shards`) and the rate-limit counters, which isolation and the limits are built on, the helper that writes a company's history in the batch of its change, and the sources and dead letters of the copies.
- `modules/_core/src/server/use-cases/companies/require-member.middleware.ts` - the membership check on every company route (isolation).
- `modules/_core/src/server/use-cases/companies/_repo/member.d1.repo.ts` - the index query (`core_memberships` in DB_GLOBAL), the first half of company access (isolation, [ADR-0095](../adr/0095-company-people-live-in-their-shard.md)).
- `modules/_core/src/server/use-cases/companies/_repo/shard-member.d1.repo.ts` - the member query in the company's shard, the second half of company access (isolation, [ADR-0095](../adr/0095-company-people-live-in-their-shard.md)).
- `modules/_core/src/server/use-cases/companies/_repo/company-shard-creation.d1.repo.ts` - writes a company's shard part: root unit, owner member and assignment (isolation).
- `modules/_core/src/server/use-cases/companies/_repo/unit.d1.repo.ts` - writes the root unit and its copy of the company's name and logo, only in its own company (isolation).
- `modules/_core/src/server/use-cases/companies/copies/**` - the copy queue: writes each person's and company's copies in the shards and the index's status and main role, only in the rows its message or the shard names (isolation, [ADR-0096](../adr/0096-queues.md)).
- `modules/_core/src/server/use-cases/companies/creation/create-company/create-company.complete-in-shard.logic.ts` - decides who completes a half-created company and gets its owner member (isolation, #161).
- `modules/_core/src/server/use-cases/companies/workspace/read-context/read-context.logic.ts` - completes a half-created company whose shard member stayed, only for its creator (isolation, #161).
- `modules/_core/src/server/use-cases/companies/_repo/company-creation-request.d1.repo.ts` - finds the creation request by company and person, the check behind that completion (isolation).
- `packages/server/src/http/_shared/create-app.ts` - the CSRF, body-limit and error chain in front of every route, then a module's pages and routes.
- `apps/api/src/index.ts` `no-customers: level 2` - composes the API: which environment parser, routes and pages go through that chain (the core's). Its level 2 is for mounting routes: the isolation suite proves membership only for the routes under `/api/t/:slug`, and does not see the Worker's `fetch` and `scheduled`, the environment parsing, the debug gate, a route added with `app.all` or `app.mount` (it tests no `ALL` route) nor a router with paths elsewhere, so the reviewer's security pass reports a change to those as a level 1 finding and the person merges.
- `modules/_core/src/server/use-cases/companies/workspace/_shared/workspace.router.ts` - mounts every company route behind the membership check (isolation).
- `packages/server/src/db/d1-shard-db/d1-shard-db.ts` - the only reader of the shard bindings, fails closed on an unknown one (isolation).
- `apps/api/e2e/acceptance/isolation.e2e.ts` - the suite that proves a foreign session gets 404 on every company route.
- `modules/_core/src/domain/companies/**` - company creation rules.
- `modules/_core/src/domain/_shared/slug/slug.ts` - tenant slug rules, which tenancy validates with.
- `modules/_core/src/domain/access/sign-in/return-to/return-to.ts` - the rule that keeps returnTo inside worKampo (open redirect).
- `modules/_core/src/server/use-cases/companies/selection/**` - my companies, filtered like `requireMember` (isolation).
- `modules/_core/src/server/use-cases/access/**` - tenant isolation, permissions and the session (the web's screens are not critical; the person, 2026-11-23).
- `modules/*/src/server/use-cases/billing/**` - billing.

## Level 2

- `scripts/github/app-token.mjs` - mints the agents' App token.
- `scripts/checks/mechanical-move/**` - the mechanical-move verifier: a PR it passes does not count for the 100-file limit and does not wait for CodeRabbit ([ADR-0106](../adr/0106-one-folder-per-piece.md)).
- `scripts/work/pr/pr-coderabbit/pr-coderabbit.mjs` - decides from the verifier that a PR skips the 100-file limit and CodeRabbit, and counts the files CodeRabbit would review.
- `scripts/checks/pull-request/mechanical/mechanical.mjs` - CI's check that a PR labelled `mechanical` is still a mechanical move on every push.
- `scripts/work/review/wait/wait.mechanical.mjs` - lets `pnpm work review --wait` skip CodeRabbit on a PR labelled `mechanical`.
- `scripts/work/pr/machine-account/machine-account.mjs` - reads and checks the machine account's token that opens PRs and asks CodeRabbit's review on them in the no-customers mode; the only two calls it may make.
- `scripts/cloudflare/**` - provisions Cloudflare resources and secrets.
- `scripts/deploy/**` - deploys every Worker, with its migrations, version and minimum client version.
- `.github/workflows/**` - CI, deploy and the secrets they use.
- `.claude/hooks/**` - guards that protect secrets and acceptance tests.
- `apps/api/wrangler.jsonc` - bindings and environments.
