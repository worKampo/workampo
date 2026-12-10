| ID  | Task                                                                    | Depends on | Touches                                                                                                                                                                                                                                                                                                                                                                             | Size | Level    | Status |
| --- | ----------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------- | ------ |
| T1  | Failing tests: the order in start, next, the placing verbs and the args | —          | scripts/work/start/start.order.test.mjs, scripts/work/start/start.test-support.mjs, scripts/work/next/next.test.mjs, scripts/work/relations/relations.test.mjs, scripts/work/relations/relations.position.test.mjs, scripts/work/issue/issue.parent.test.mjs, scripts/work/work-args.order.test.mjs, scripts/work/test-support/fixtures.mjs, scripts/project/project-check.test.mjs | M    | standard | done   |
| T2  | Profile list, arguments, help, block --remove and sub-issue placing     | T1         | project.yaml, scripts/project/project-check.mjs, scripts/work/work-args.mjs, scripts/work/work-help.mjs, scripts/work/status/status.mjs, scripts/work/relations/, scripts/work/order/, scripts/work/work-args.order.test.mjs, scripts/project/project-check.test.mjs                                                                                                                | M    | standard | done   |
| T3  | start refuses out of order; --out-of-order comments the reason          | T2         | scripts/work/order/, scripts/work/start/start.mjs, scripts/work/start/order-check.mjs, scripts/work/start/start.order.test.mjs, scripts/work/start/start.test-support.mjs                                                                                                                                                                                                           | M    | standard | done   |
| T4  | next prints the next ticket                                             | T3         | scripts/work/next/, scripts/work/work.mjs                                                                                                                                                                                                                                                                                                                                           | S    | standard | done   |
| T5  | issue create --parent, --after, --first and the warning without parent  | T2         | scripts/work/issue/                                                                                                                                                                                                                                                                                                                                                                 | S    | standard | done   |
| T6  | Docs: work.md, refinement.md, slice-prd.md                              | T3, T4, T5 | docs/procedures/work.md, docs/procedures/refinement.md, docs/procedures/slice-prd.md                                                                                                                                                                                                                                                                                                | S    | standard | done   |

Waves: 1 → T1 · 2 → T2 · 3 → T3 · 4 → T4 [P] T5 · 5 → T6

Notes:

- PR size estimate: the `Touches` add up to about 25 files, far under 100.
- Specify: no Gherkin (chore, harness tool); the "Done when" of the issue are the examples.
- T1 is the `test-designer`'s, as in tickets 295, 296 and 354: each new test wraps its real assertions in `assert.throws(() => { … })` (or `await assert.rejects(async () => { … })`) with the comment `// T1 of #392: flips in T<k> (replace assert.throws with its body)`, so `pnpm check` stays green. Tests go only through the existing verbs (`start`, `block`, `subIssue`, `issueCreate`, `parseArgs`, `validate`) and the new `next` with the fake `io` of their folder; a test of a module that does not exist yet (`scripts/work/next/next.mjs`) imports it dynamically inside the wrapped body, so the file loads today. T6 is the orchestrator's (it writes `docs/`).
- Every new test file stays at most 400 lines; every code file at most 200 (`issue.mjs` is at 199 and `work-args.mjs` at 197: T2 moves `HELP` to `scripts/work/work-help.mjs` and the new cross-checks to `scripts/work/order/order-args.mjs`; T5 moves the problem checks of `issue.mjs` to `scripts/work/issue/issue-checks.mjs`).

**Profile (T2)**

- `project.yaml` gets `work: { unorderedPrds: [384, 390] }` (Mantenimiento and Diferido técnico), with a comment naming ADR-0091. The schema of `scripts/project/project-check.mjs` requires `work` as a strict object whose `unorderedPrds` is an array of positive integers; a missing `work`, a string or a 0 in the list is an error. The fixture `CONFIG` of `scripts/work/test-support/fixtures.mjs` gets `work: { unorderedPrds: [384, 390] }`.

**Arguments and help (T2)**

- `start <n> --out-of-order "<reason>"`: a value option (`outOfOrder`), only on `start`; an empty or blank reason is an error ("--out-of-order needs a reason").
- `next [--json]`: a new command, no issue numbers, no value options.
- `sub-issue <prd> <n> [--after <m> | --first]`: `--after` is a value option (`after`, parsed as an issue number), `--first` a flag (`first`); both together is an error.
- `issue create … [--parent <prd>] [--after <m> | --first]`: `--parent` a value option (`parent`, an issue number); `--after` or `--first` without `--parent` is an error; both together is an error.
- `block <n> --by <m> [--remove]`: `--remove` a flag (`remove`), only on `block`.
- Any of these options on another command is "<command> takes no <option>." as today.
- `HELP` lists the new command and options, one line each like the others. It moves to `scripts/work/work-help.mjs`; `work-args.mjs` imports it for its errors and re-exports it, so `status.mjs` and the tests keep importing `HELP` from `./work-args.mjs`.
- The cross-checks of the new options (`--after` with `--first`, `--after`/`--first` without `--parent`, a blank `--out-of-order`, `next` with numbers) go to a `checkOrderArgs(args)` in `scripts/work/order/order-args.mjs`, called by `parseArgs` like `checkReviewArgs`, so `work-args.mjs` stays under 200 lines.

**block --remove and sub-issue placing (T2, `scripts/work/relations/`)**

- `block <n> --by <m> --remove`: reads the blockers as today; when `m` is not among them writes nothing (`removed: false`, line "#n was not blocked by #m"); else resolves the id of `m` (`gh api repos/<R>/issues/<m> --jq .id`) and runs `gh api -X DELETE repos/<R>/issues/<n>/dependencies/blocked_by/<id>` (`removed: true`, line "#n is no longer blocked by #m"). JSON: `{ number, blockedBy, removed }`. Without `--remove`, nothing changes (same calls, same JSON).
- `sub-issue <prd> <n> --after <m>` / `--first`: order of calls: parent of `n` (as today); the PRD's sub-issues in order, every page (`gh api --paginate repos/<R>/issues/<prd>/sub_issues --jq '.[] | {number, id, state}'`, one JSON object per line); refusals before any write: `m` equal to `n` ("#n cannot go after itself"), `m` not a sub-issue of the PRD ("#m is not a sub-issue of #prd"), `n` under another parent (as today). Then, when `n` is not yet under the PRD, add it as today (its id, `POST …/sub_issues`). Then move it unless it is already in place (right after `m`, or first): `gh api -X PATCH repos/<R>/issues/<prd>/sub_issues/priority -F sub_issue_id=<id of n> -F after_id=<id of m>`; for `--first`, `-F before_id=<id of the current first sub-issue>`. JSON with a position: `{ prd, number, added, moved, after: m }` or `{ …, moved, first: true }`; without `--after`/`--first` the calls and the JSON stay exactly as today. Lines: "#n is now a sub-issue of #prd, after #m" (or ", first"), "#n moved after #m in #prd" (or "moved first in #prd"), "#n was already after #m in #prd" (or "already first in #prd").
- `--first` when `n` is or becomes the only sub-issue (an empty PRD): only the POST is written, no PATCH, and the JSON says `moved: false` (it is already first).
- One exported function places an issue (`placeSubIssue`), used by `sub-issue` and by `issue create --parent` (T5).
- The reader of a PRD's sub-issues in order is written once, by T2, in `scripts/work/order/sub-issues.mjs`; `relations`, `start` (T3), `next` (T4) and `issue` (T5) import it. T3 adds the other readers (blockers, milestone, open PRDs) to `scripts/work/order/`.

**The order in start (T3)**

- Only for a new branch, as the refinement check: re-running `start` on a started ticket never checks the order. The order check runs before the refinement check and before any write.
- Reads, in a new `scripts/work/order/` module shared with `next`: the open blockers of an issue (`gh api --paginate repos/<R>/issues/<n>/dependencies/blocked_by --jq '.[] | select(.state == "open") | .number'`), the PRD's sub-issues in order (as in T2), the PRD's milestone (`gh api repos/<R>/issues/<prd> --jq .milestone.title`), and the open PRDs (`gh issue list --repo <R> --label type:prd --state open --limit 200 --json number,title,milestone`).
- The PRD is the ticket's parent (`parentOf`, the API, else the body's "PRD #N"). Problems, all listed together:
  - the ticket has an open blocker: "#n is blocked by #m (open)", one line per blocker;
  - the PRD has an open blocker: "PRD #p is blocked by #m (open)";
  - earlier sub-issues of the PRD are open: "earlier sub-issues of PRD #p are open: #a, #b";
  - the PRD's milestone is `Post-MVP` and some open PRD of milestone `MVP` is not in `work.unorderedPrds`: "PRD #p is Post-MVP while MVP PRDs are open: #a, #b".
- A PRD in `work.unorderedPrds` is outside the chain: its own blockers and the sub-issue order are not read; the ticket's own blockers and the Post-MVP rule still count. That is how Mantenimiento (MVP) starts at any time, as the issue says ("sin mirar la cadena"), and a ticket of Diferido técnico (Post-MVP) still asks for `--out-of-order` while the MVP is open; the MVP PRDs that count never include the unordered ones (Mantenimiento never closes). (Spec pass of Tasks, gap 1.)
- The PRD's milestone is read on its own (`gh api …/issues/<prd> --jq .milestone.title`) even though the list of open PRDs carries it: the ticket's PRD may be closed, and then it is not in that list.
- A ticket with no PRD: a warning "#n has no parent PRD: its order is not checked; place it with pnpm work sub-issue <prd> n (ADR-0091)", and only its own blockers count.
- With problems and no `--out-of-order`: refuse before any write, `Refused: #n is out of order:` with one `- ` line per problem, then `To start it on purpose: pnpm work start n --out-of-order "<reason>"`.
- With problems and `--out-of-order "<reason>"`: the reason goes through the write rules (`writeProblems`; a hit refuses, nothing written); the start goes on and the App comments on the issue (`gh issue comment n --repo <R> --body-file -`, the body as input) with `## Out of order (YYYY-MM-DD)`, a blank line, `Started out of order: <reason>`, a blank line, `Skipped:` and the problems as `- ` lines. `--dry-run` prints it as "Would run" and writes nothing.
- With no problems and `--out-of-order`: no comment, a line "#n is in order: --out-of-order is not needed".
- A failed read refuses (the order cannot be checked), never starts.

**next (T4, `scripts/work/next/next.mjs`)**

- The head PRD: among the open PRDs not in `work.unorderedPrds`, those of milestone `MVP` (or, when none is open, `Post-MVP`) that have no open blocker. More than one: a warning "the PRD chain has several heads: #a, #b; fix it with pnpm work block" and the lowest number is used. None: "No ordered PRD is open." and `{ prd: null, number: null }`.
- The ticket: the first open sub-issue of the head PRD. None: "PRD #p has no open sub-issue: close it (docs/process/cycle.md#prd-lifecycle)" and `{ prd: p, number: null }`.
- Its board column, by GraphQL (a read): `gh api graphql -f query=<issue(number) { projectItems { project { number } fieldValueByName(name: "Status") … } }> -F owner=… -F name=… -F number=…`, the item of the board's project number (from `github.board`). Lines:
  - Ready: "Next: #n <title> (PRD #p)";
  - Backlog or no card: "#n is not refined yet (Backlog): refine it first (PRD #p)" (the issue's «falta refinar #N»);
  - any other column: "#n is in <column> (PRD #p): the next ticket waits for it".
  - The board not readable: a warning and "Next: #n <title> (PRD #p), column unknown".
- JSON: `{ prd, number, title, column, ready }`.
- `work.mjs` registers `next`; read-only, it needs the App token as every command except `help` and `run`, and no identity check.

**issue create --parent (T5)**

- `--parent` with a `type:prd` label refuses: "a PRD has no parent PRD (ADR-0091)".
- With `--after`, the PRD's sub-issues are read and the refusals of `placeSubIssue` checked before `gh issue create`, so a refused position creates nothing.
- After the issue and its refinement comment: `placeSubIssue` with the new number; a failure says "Created #n (url) but placing it under #prd failed: …".
- JSON gets `parent` (and `after` or `first`) only when `--parent` is given; without it the calls and the JSON stay as today.
- `--dry-run` with `--parent`: the reads before the create still run (the PRD's sub-issues with `--after`/`--first`, and their refusals); the create and the placing print as "Would run" with `<new>` for the new issue's number and id, nothing reads the new issue, and nothing is written.
- Without `--parent` and without a `type:prd` label: a warning (not a refusal) "#n has no parent PRD: place it with pnpm work sub-issue <prd> n --after <m> (ADR-0091)".

**Docs (T6)**

- `docs/procedures/work.md`: the table rows of `start`, `next`, `sub-issue`, `block`, `issue create`, and the "Start" section (the order check, `work.unorderedPrds`, `--out-of-order`).
- `docs/procedures/refinement.md`: the "Until `pnpm work` places it (… ticket 392)" sentence becomes the command to use.
- `docs/procedures/slice-prd.md`: P3 creates each ticket with `--parent <prd> --after <m>`.
