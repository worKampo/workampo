| ID  | Task                                                                                                                                               | Depends on | Touches                                                  | Size | Level    | Status  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------- | ---- | -------- | ------- |
| T1  | Failing tests: the Progress comment shows the review command as code; review --wait waits for CodeRabbit's answer to a review asked on the head    | —          | scripts/work/work.test.mjs, scripts/work/review.test.mjs | S    | standard | done    |
| T2  | Fix both: the Progress command in code; review --wait waits after a newer review request                                                           | T1         | scripts/work/work.mjs, scripts/work/review.mjs           | S    | standard | done    |
| T3  | Split work.mjs and its tests into one file per subcommand plus shared helpers, behaviour unchanged                                                 | T2         | scripts/work/                                            | M    | standard | done    |
| T4  | Biome rules also in scripts/: named-object parameters, no nested ternaries or comma operator; files over ~300 lines split or with a written reason | T3         | biome.json, commitlint.config.mjs, scripts/              | M    | max      | pending |

Waves: 1 → T1 · 2 → T2 · 3 → T3 · 4 → T4
