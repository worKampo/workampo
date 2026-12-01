| ID  | Task                                                                                                            | Depends on | Touches                                                           | Size | Level    | Status |
| --- | --------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------- | ---- | -------- | ------ |
| T1  | Failing test: the rulesets' invariants (approval stays, checks have no bypass, no App bypass)                   | —          | scripts/github/rulesets.test.mjs                                  | S    | max      | todo   |
| T2  | Split the master ruleset: master-checks.json without bypass, master.json with the approval and the admin bypass | T1         | .github/rulesets/master.json, .github/rulesets/master-checks.json | S    | max      | todo   |
| T3  | Docs: ADR-0041 Updates, branching.md says how the person merges                                                 | T2         | docs/adr/0041-agent-boundaries.md, docs/process/branching.md      | S    | standard | todo   |

Waves: 1 → T1 · 2 → T2 · 3 → T3
