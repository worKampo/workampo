| ID  | Task                                                                                                | Depends on | Touches                                                                                          | Size | Level    | Status |
| --- | --------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------ | ---- | -------- | ------ |
| T1  | Repoint ADR-0091 to ADR-0094 in `pnpm work` comments, messages and their tests                      | —          | scripts/work/, scripts/project/project-check.test.mjs                                            | S    | standard | todo   |
| T2  | Repoint D24, D34, D35 and ADR-0034 to ADR-0094 in labels, issue templates, setup-repo and plan sync | —          | .github/labels.yml, .github/ISSUE_TEMPLATE/, scripts/github/setup-repo.sh, scripts/plan/sync.mjs | S    | standard | todo   |

Waves: 1 → T1 [P] T2

Notes:

- No test designer wave: the ticket has no examples nor living spec (Definition of Ready: chore); T1 changes the existing message tests in the same commit as the messages, as "Done when" asks.
- PR size estimate: 17 files in `scripts/work/` + `scripts/project/project-check.test.mjs` + `.github/labels.yml` + 5 issue templates + `scripts/github/setup-repo.sh` + `scripts/plan/sync.mjs` = 26 files (`.github/ISSUE_TEMPLATE/config.yml` has no reference), far under 100.
- No manual step: the labels workflow applies the new descriptions on merge.
