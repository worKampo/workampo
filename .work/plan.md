Ticket #235 · Branch: feature/235-el-nucleo-en-modules-core-src-por-donde

## Seams and sharing

No provider, rule, text or behaviour changes: only where the core's files live and how they import each other.

| Today                   | After                                 |
| ----------------------- | ------------------------------------- |
| `modules/_core/domain/` | `modules/_core/src/domain/`           |
| `modules/_core/i18n/`   | `modules/_core/src/i18n/`             |
| `modules/_core/api/`    | `modules/_core/src/server/use-cases/` |
| `modules/_core/db/`     | `modules/_core/src/server/db/`        |
| `modules/_core/client/` | `modules/_core/src/app/use-cases/`    |
| `modules/_core/web/`    | `modules/_core/src/app/web/`          |
| `modules/_core/docs/`   | stays                                 |

### Imports inside the core

`package.json` gets an `imports` field; every target is a `.ts` file, since no layer imports a `.tsx` of another (checked: the 120 self-imports today point at `domain`, `client`, `db`, `i18n` and the contract).

```json
"imports": {
  "#domain/*": "./src/domain/*.ts",
  "#i18n/*": "./src/i18n/*.ts",
  "#server/*": "./src/server/*.ts",
  "#app/*": "./src/app/*.ts"
}
```

A self-import `@workampo/core/<key>` becomes `#<alias>/<file path without .ts>`, read from today's `exports` (for example `@workampo/core/client/access/me` → `#app/use-cases/access/me.hook`). Imports within a layer stay relative.

Probe (2026-12-02, reverted): `#domain/…` in one API route and one web component; tsc (both configs), dependency-cruiser, knip, the `core-api` Workers pool, the `core` jsdom project, the Vite build and `wrangler deploy --dry-run` all resolved it. No fallback needed.

### Public exports

`exports` keeps only the entries imported from outside the core (26 today, all from `apps/`); each key is the path under `src/` without the extension:

```json
"./server/use-cases/contract": "./src/server/use-cases/contract.ts",
"./app/use-cases/_shared/api-error": "./src/app/use-cases/_shared/api-error.ts",
"./app/web/route-tree": "./src/app/web/route-tree.ts"
```

The imports in `apps/` change with the keys. The renaming keys go (`./client/errors` → `error-key.ts` becomes `./app/use-cases/_shared/error-key`).

New convention check in `scripts/conventions/package-rules.mjs`, with its test: in a module's `package.json`, each `exports` key equals its value without `./src` and the extension, and no file of the module imports its own package name. Unused entries are already caught by knip.

Decided by the person (2026-12-02): the test helper `api/_shared/testing/api-requests` is no longer exported. `apps/api/src/index.int.test.ts` gets its own copy in `apps/api/test/api-requests.ts`, beside `setup.ts`, with only what it uses: `newEmail`, `newIp`, `signIn`, `sessionToken`, `me` and the `postJson` behind them. `FAKE_VALID_CODE` comes from the fake provider, which becomes a public entry: it is the local provider's data, not a test helper.

### Rules that follow the paths

- dependency-cruiser: the module rules move to the new layers, and these are added:
  - `domain` imports nothing of the module;
  - `i18n` imports neither `server/` nor `app/`;
  - `server/` does not import `app/`;
  - `app/` imports `server/` only as types from `contract.ts`;
  - `app/use-cases/` does not import `app/web/`.
- Conventions (`scripts/conventions/*.mjs`): the `API`, `WEB_VIEW`, `API_SRC` and `APP_CORE` patterns, the `src/` layout roots and the hook mirror rule (`app/use-cases/X` needs `server/use-cases/X`), with their tests on the new paths.
- Configs:
  - `modules/_core/tsconfig.json` and `tsconfig.web.json` (`include`);
  - `vitest.config.ts` (the projects' `include`);
  - `packages/db/drizzle.config.ts` (schema path);
  - Tailwind's `@source` (`modules/*/src/app/web/**`);
  - `.jscpd.json` and `biome.json` if they name the paths;
  - `apps/web/tsconfig.json`.
- Scripts:
  - `scripts/build/web-size-budget.mjs` and `no-fake-provider.mjs`;
  - `scripts/checks/examples.mjs`, `temporaries.mjs` and `acceptance-order`;
  - `scripts/i18n/check-keys.mjs`, `scripts/db/migration-new.mjs` and `scripts/specs/ids.mjs`;
  - `scripts/test-new`, `scripts/work/work.mjs`;
  - and their tests.
- Docs:
  - `docs/procedures/critical-paths.md`, `AGENTS.md`, code conventions, testing and living-specs procedures;
  - glossary, design patterns and content;
  - the plan template;
  - the agents' briefs (slicer, test designer), `modules/_core/docs/README.md`;
  - ADR-0079 gets a dated Updates line.

## Data model

No change.

## API contracts

No change: same routes, shapes and errors. The contract's public key moves from `@workampo/core/api/contract` to `@workampo/core/server/use-cases/contract`.

## Migrations

None. Migrations and seeds stay in `packages/db` (ADR-0079); only drizzle's schema path changes, and `pnpm db:migration:new` must still find no difference.

## Flags

None.

## Analytics events

None.

## Risks

- **A check stops reaching the moved code and stays green** (it happened in i#225). Mitigation: every rule whose path changes gets a test with a path in the new layout, and after the move each check is run against a deliberate violation before it is reverted.
- **Tailwind misses classes.** Mitigation: the web's CSS is compared byte for byte before and after.
- **The critical paths change name**, and a missed path leaves a critical file without `size:L` protection. Mitigation: `critical-paths.md` is rewritten from the new tree, and its check is run against a moved critical file.
- **Windows locks folders during `git mv`.** Mitigation: move file by file, as in i#225.
- **One commit with many files.** Tasks: T1 the move, the `#` self-imports and every config or script that resolves a path (moving alone cannot be green); T2 public `exports` and the imports in `apps/`; T3 dependency-cruiser and conventions with their tests; T4 docs and ADR-0079. `pnpm check` green after each.
