# Tasks

Ticket #291 · chore, no living spec: the contract is the issue's "Done when" plus the section below.

| ID  | Task                                                                                                                                                                                                                                                                                                                                                                                        | Depends on  | Touches                                                                                                                                                                                                                                                                                                                                                                                                       | Size | Level    | Status |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------- | ------ |
| T1  | Failing tests (`{ todo: 'ticket 291' }`): write rules, the six verbs, their arguments, short `--json` of status and inbox, the PR title in `check:pr`, the deny rule                                                                                                                                                                                                                        | —           | scripts/work/write-rules.test.mjs, scripts/work/issue/issue.test.mjs, scripts/work/board-move/board-move.test.mjs, scripts/work/relations/relations.test.mjs, scripts/work/work-args.test.mjs, scripts/work/status/status.test.mjs, scripts/work/inbox/inbox.test.mjs, scripts/work/work-test-support.mjs, scripts/checks/pr-body.test.mjs, scripts/checks/test-support.mjs, scripts/agents/settings.test.mjs | M    | standard | done   |
| T2  | Write rules (closing keyword, machine path or local folder name, "No entra") and `issue create`, `issue comment` (with `--replace`), `issue edit`, with their arguments and dispatch                                                                                                                                                                                                        | T1          | scripts/work/issue/, scripts/docs/check-docs.mjs, scripts/work/work-args.mjs, scripts/work/work.mjs                                                                                                                                                                                                                                                                                                           | M    | standard | done   |
| T3  | `board move`, `block` and `sub-issue`, with their arguments and dispatch and the whole help text; `moveCard` says whether it moved                                                                                                                                                                                                                                                          | T2          | scripts/work/board-move/, scripts/work/relations/, scripts/work/board.mjs, scripts/work/work-args.mjs, scripts/work/work.mjs                                                                                                                                                                                                                                                                                  | S    | standard | done   |
| T4  | Short, compact `--json` of `status` and `inbox`                                                                                                                                                                                                                                                                                                                                             | T1          | scripts/work/status/status.mjs, scripts/work/inbox/inbox.mjs                                                                                                                                                                                                                                                                                                                                                  | S    | standard | done   |
| T5  | `check:pr` rejects a closing keyword before `#n` in the PR title                                                                                                                                                                                                                                                                                                                            | T1          | scripts/checks/pr-body.mjs, scripts/checks/context.mjs, scripts/checks/pr.mjs                                                                                                                                                                                                                                                                                                                                 | S    | standard | done   |
| T6  | Deny rule of the `gh` writes in `.claude/settings.json`                                                                                                                                                                                                                                                                                                                                     | T1          | .claude/settings.json                                                                                                                                                                                                                                                                                                                                                                                         | S    | standard | done   |
| T7  | Docs (orchestrator): the writes the verbs cover go only through `pnpm work` (AGENTS.md sections 4-6, work.md); the verbs in refinement step 7, the PRD lifecycle (`board move`, `sub-issue`, no more "ningún script mueve la tarjeta de un PRD") and the Work log (`issue comment --replace`); traceability lists the title check as blocking and drops "the PR title is not checked by CI" | T3 T4 T5 T6 | AGENTS.md, docs/procedures/work.md, docs/procedures/traceability.md, docs/procedures/refinement.md, docs/process/cycle.md, docs/agents/orchestrator.md                                                                                                                                                                                                                                                        | S    | standard | done   |
| T8  | Verify round 1 (reviewer spec): only `board move` refuses an unknown column, the other callers of `moveCard` keep the warning; `issue create` stops before the refinement comment when the created URL has no issue number; the first line for `--replace` is read once                                                                                                                     | T3          | scripts/work/board.mjs, scripts/work/board-move/, scripts/work/issue/issue.mjs, scripts/work/issue/issue.test.mjs                                                                                                                                                                                                                                                                                             | S    | standard | done   |

Waves: 1 → T1 · 2 → T2 [P] T4 [P] T5 [P] T6 · 3 → T3 · 4 → T7 · 5 → T8

## Contract

Pinned so the tests (T1) and the code (T2-T6) agree. `R` is `config.github.repository`. Every verb acts as the App (`ensureAppToken`, already in `work.mjs`), takes `--dry-run` (prints the write calls through `actor`, runs no write) and `--json`. With `--json` it prints one compact JSON object (`JSON.stringify(x)`, no indentation) with only the fields listed; without it, one short line for the person. A refused write exits 1, names every problem, and makes no write call.

### Write rules (T2)

`writeProblems(text, files)` in `scripts/work/issue/write-rules.mjs` (moved from `scripts/work/` in Build: that folder allows 8 code files) returns a list of problems, empty when the text may be written:

- each `closingRefs(text)` of `scripts/lib/closing-keywords.mjs`: `closes #N with a closing keyword: <CLOSING_HINT>`;
- a machine path or local folder name: the `localPaths` rule of `scripts/docs/check-docs.mjs` called with `files` = `{ read, readLocal }`, the same readers `localPaths` takes (never a second copy of its patterns). `files` defaults to readers of the repo's `project.yaml` and of the person's git-ignored local file, the ones `check-docs.mjs` uses in its own run (export them); tests pass fakes, so both branches are tested: a machine path and a folder name from the profile;
- each `findNoEntra(text)` of `scripts/lib/no-entra.mjs`.

The verbs run it on every text they write: title, body file, refinement file, comment body file.

### `issue create --title "<t>" --body-file <f> --milestone <m> --label <l> [--label <l>…] [--refinement-file <f>]`

- Refuses: no `--milestone`, or a milestone other than `MVP` or `Post-MVP` ([vision](../docs/product/vision.md#mvp), AGENTS.md section 5); no `size:` label or more than one, except for a note (body opens with `Pendiente de refinar`) and a PRD (title opens with `[PRD]`), which have none ([refinement](../docs/procedures/refinement.md#firm-ticket-or-note)); any write-rule problem in the title, the body or the refinement.
- Calls: `gh issue create --repo R --title <t> --body-file <f> --milestone <m> --label <l1> --label <l2>…`, whose output ends with the issue URL; then, with `--refinement-file`, `gh issue comment <n> --repo R --body-file <refinement>`.
- `--json`: `{"number":n,"url":"<issue url>"}`.

### `issue comment <n> --body-file <f> [--replace]`

- Refuses: a write-rule problem in the body.
- Without `--replace`: `gh issue comment <n> --repo R --body-file <f>`, output the comment URL.
- With `--replace` (the "Work log", a "Refinement" outcome): reads the comments with `readComments` (`gh api repos/R/issues/<n>/comments --paginate --jq .[]`) and edits the newest one by `workampo-agents[bot]` (type `Bot`) whose first line equals the body's first line: `gh api -X PATCH repos/R/issues/comments/<id> -F body=@<f>`. With none, it posts a new one as above. Never edits a comment by anyone else.
- `--json`: `{"number":n,"url":"<comment url>","replaced":true|false}`.

### `issue edit <n> [--title "<t>"] [--body-file <f>] [--milestone <m>] [--label <l>…] [--remove-label <l>…]`

- Reads `gh issue view <n> --repo R --json title,body,labels,milestone`.
- Adding a `size:` label removes the issue's other `size:` labels in the same call (only the confirmed one remains, [refinement](../docs/procedures/refinement.md#steps) step 7).
- Refuses: a write-rule problem in the new title or body; a result with no milestone, a milestone other than `MVP` or `Post-MVP`, or no `size:` label (same note and PRD exceptions, judged on the resulting title and body).
- Calls: `gh issue edit <n> --repo R [--title <t>] [--body-file <f>] [--milestone <m>] [--add-label <l>…] [--remove-label <l>…]`.
- `--json`: `{"number":n,"url":"<issue url>"}`.

### `board move <n> <column>` (T3)

- Takes the issue URL from `viewIssue` and calls `moveCard`, which now returns `true` when the card moved and `false` when it warned. A column that is not an option of the board's Status field is refused (exit 1), not warned: checked before the card is touched (`moveCard` today turns it into a caught TypeError). With `--dry-run` nothing is read from the board and `moved` is `false`.
- `--json`: `{"number":n,"column":"<column>","moved":true|false}`.

### `block <n> --by <m>` (T3)

- Refuses `n` equal to `m`.
- Reads `gh api repos/R/issues/<n>/dependencies/blocked_by --jq [.[].number]`; when `m` is already there, writes nothing.
- Else `gh api repos/R/issues/<m> --jq .id`, then `gh api -X POST repos/R/issues/<n>/dependencies/blocked_by -F issue_id=<id>`.
- `--json`: `{"number":n,"blockedBy":m,"added":true|false}`.

### `sub-issue <prd> <n>` (T3)

- Reads `gh api repos/R/issues/<n>/parent --jq .number` (an error such as a 404 means no parent). The same PRD: writes nothing. Another parent: refuses and names it.
- Else `gh api repos/R/issues/<n> --jq .id`, then `gh api -X POST repos/R/issues/<prd>/sub_issues -F sub_issue_id=<id>`.
- `--json`: `{"prd":prd,"number":n,"added":true|false}`.

### `status --json` and `inbox --json` (T4)

- `status --json`, with or without numbers: `{"boardRead":bool,"tickets":[…]}`, each ticket only `number, title, size, column, step, next, waitingForHuman, openQuestions, done, total, branch, pr`, where `pr` is `{"number":n,"ci":"<summary>"}` or `null`. Never the progress text, its source, URLs or the draft flag.
- `inbox --json`: `[{"kind":…,"text":…,"url":…}]`, compact.

### PR title in `check:pr` (T5)

- The "PR body and labels" check also reads the title: `PR_TITLE` from the environment when set, else `gh api repos/<GH_REPO>/pulls/<PR_NUMBER> --jq .title` when `PR_NUMBER` is set, else no title check. Not through the workflow: `.github/workflows/**` is a critical path and the App cannot push it.
- Each closing ref in the title is an error: `the title closes #N with a closing keyword: <CLOSING_HINT>`. Renovate PRs too: the rule does not depend on a ticket.
- The header comment of `scripts/checks/pr.mjs`, which lists the environment, names `PR_TITLE` and `PR_NUMBER`.

### Deny rule (T6)

`permissions.deny` of `.claude/settings.json` gains, for the `Bash` tool and the same for the `PowerShell` tool (separate rule names on this Windows setup): `gh issue create*`, `gh issue edit*`, `gh issue comment*`, `gh pr create*` (no space before `*`, so the bare command with no arguments is denied too), `gh project *`, `gh api *-X*` and `gh api *--method*` (these two also catch `-XPOST` and `--method=POST`), and `gh api graphql *mutation*` (the hand-written "blocked by" mutation the issue names is a write with no `-X`). Not covered, recorded: `gh api … -f field=…` without a method is an implicit POST, and `gh issue close`, `gh pr comment`, `gh pr edit`, `gh label` stay allowed; the docs say that the writes the verbs cover go through `pnpm work`, not every write. Claude Code's documented matching (code.claude.com/docs/en/permissions): `*` matches any text anywhere, a pattern is anchored at the start of the command, a deny rule matches past leading assignments such as `GH_TOKEN=$(…)` and checks every subcommand of `&&`, `;`, `|`. So no `GH_TOKEN=*` variants are needed. Not denied: `gh issue view`, `gh pr view`, `gh api` without a method, `pnpm work …`, and a `grep` whose pattern names one of those commands. The test reads the file and matches sample commands with that syntax (strip leading `NAME=value` assignments, split on `&&`, `;`, `|`, then a glob anchored at the start, `*` any characters). The rule is a guardrail for the usual invocation, not a boundary: a script that spawns `gh` is not seen; the boundary stays the App token and the rulesets ([ADR-0041](../docs/adr/0041-agent-boundaries.md)).
