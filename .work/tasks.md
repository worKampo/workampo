| ID  | Task                                                                                     | Depends on | Touches                                                                                                | Size | Level    | Status  |
| --- | ---------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------ | ---- | -------- | ------- |
| T1  | Failing test: the shell shows the menu sections the app mounts, in order                 | —          | modules/_core/src/app/web/companies/workspace/workspace.route.test.tsx                                 | S    | standard | done    |
| T2  | `module.ts` with the id, the core's menu section, mounted by apps/web through the router | T1         | modules/_core/module.ts, modules/_core/package.json, modules/_core/src/app/web/, apps/web/src/main.tsx | M    | standard | pending |
| T3  | Docs: where a module declares its id and menu section                                    | T2         | docs/process/code-conventions.md                                                                       | S    | standard | pending |

Waves: 1 → T1 · 2 → T2 · 3 → T3
