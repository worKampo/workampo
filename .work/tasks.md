| ID  | Task                                                                      | Depends on | Touches                                                                                                  | Size | Level    | Status |
| --- | ------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------- | ---- | -------- | ------ |
| T1  | Commit-msg test reads its temporary repo even inside a git hook           | —          | scripts/git/commit-msg.test.mjs                                                                          | S    | standard | done   |
| T2  | pnpm work run shares verify's steps, refusals and blank credentials       | T1         | scripts/work/verify.mjs, scripts/work/verify.test.mjs, scripts/work/work-args.mjs, scripts/work/work.mjs | S    | standard | done   |
| T3  | work.md table and Run section, AGENTS.md command row                      | T2         | docs/procedures/work.md, AGENTS.md                                                                       | S    | standard | done   |
| T4  | run serves the folder it is launched from, each with its database         | T3         | scripts/work/verify.mjs, scripts/work/verify.test.mjs, docs/procedures/work.md, AGENTS.md                | S    | standard | done   |
| T5  | Regression test: the commit-msg test leaves a worktree hook repo non-bare | T1         | scripts/git/commit-msg.test.mjs, docs/learnings.md                                                       | S    | standard | done   |

Waves: 1 → T1 · 2 → T2 · 3 → T3 · 4 → T4 · 5 → T5
