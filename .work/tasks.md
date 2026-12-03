| ID  | Task                                                                  | Depends on | Touches                                                                                                        | Size | Level    | Status |
| --- | --------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------- | ---- | -------- | ------ |
| T1  | Failing tests: lint, PR migration check and backward-compat selection | —          | scripts/db/lint-migrations.test.mjs, scripts/checks/migrations.test.mjs, scripts/db/backward-compat.test.mjs   | S    | max      | done   |
| T2  | `db:lint-migrations` in `pnpm check`                                  | T1         | scripts/db/lint-migrations.mjs, scripts/db/lint-migrations.test.mjs, package.json                              | M    | max      | todo   |
| T3  | `check:pr`: applied migrations untouched, contract issue released     | T2         | scripts/checks/migrations.mjs, scripts/checks/migrations.test.mjs, scripts/checks/pr.mjs                       | M    | max      | todo   |
| T4  | Backward-compatibility test in `check:ci`                             | T3         | scripts/db/backward-compat.mjs, scripts/db/backward-compat.test.mjs, package.json                              | M    | max      | todo   |
| T5  | Docs: ADR-0033 Update, `db-migrations.md` procedure, traceability     | T4         | docs/adr/0033-expand-contract-migrations.md, docs/procedures/db-migrations.md, docs/procedures/traceability.md | S    | standard | todo   |

Waves: 1 → T1 · 2 → T2 · 3 → T3 · 4 → T4 · 5 → T5
