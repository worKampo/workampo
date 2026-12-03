| ID  | Task                                                                                            | Depends on | Touches                                                                                          | Size | Level    | Status  |
| --- | ----------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------ | ---- | -------- | ------- |
| T1  | Failing test: the purge removes only requests over 7 days whose company is complete or not live | —          | modules/_core/src/server/use-cases/companies/creation/purge-creation-requests/                   | S    | standard | done    |
| T2  | The purge, in batches within the free plan's query limit, run by the daily cron                 | T1         | modules/_core/src/server/use-cases/companies/, modules/_core/package.json, apps/api/src/index.ts | M    | standard | pending |

Waves: 1 → T1 · 2 → T2
