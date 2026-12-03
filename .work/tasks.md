| ID  | Task                                                                       | Depends on | Touches                                                                                                                           | Size | Level    | Status  |
| --- | -------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- | ---- | -------- | ------- |
| T1  | Example companies-161-1 in the living spec and its failing acceptance test | —          | modules/_core/docs/companies.md, apps/api/e2e/acceptance/companies.e2e.ts                                                         | S    | standard | pending |
| T2  | The creation request keeps the form's default language (expand migration)  | T1         | modules/_core/src/server/db/schema/global.d1.ts, packages/db/migrations/global.d1/, modules/_core/src/server/use-cases/companies/ | M    | max      | pending |
| T3  | Reading the context completes a half-created company for its creator       | T2         | modules/_core/src/server/use-cases/companies/                                                                                     | M    | max      | pending |

Waves: 1 → T1 · 2 → T2 · 3 → T3
