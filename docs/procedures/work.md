# Procedure: `pnpm work`

One entry for the ticket cycle. Why: [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md). Code: [`scripts/work/`](../../scripts/work/), one file or folder per command; the entry is `work.mjs`.

Issue numbers are written `15` or `#15`; docs use the form without `#`. Commands that write take `--dry-run`, which prints what they would run, and are safe to repeat.

| Command | What |
|---|---|
| `pnpm work` | Help; on a ticket branch, also the "Next" line of its progress |
| `pnpm work status [n…] [--json]` | What is in progress; with numbers, the detail of those tickets. `--json` prints one short line: number, title, size, column, step, next, waiting, questions, tasks, branch and PR |
| `pnpm work inbox [--json]` | Only what waits for the person: PRs to review, deployments to approve, tickets waiting on them |
| `pnpm work issue create --title "<t>" --body-file <f> --milestone <m> --label <l>… [--refinement-file <f>] [--parent <prd> [--after <m> \| --first]]` | Creates an issue ([GitHub writes](#github-writes)); refuses without `MVP` or `Post-MVP` or without exactly one `size:` label (a note or a PRD has none); with `--refinement-file`, posts it as its first comment, and the firm ticket may have no `size:` yet: its size is only proposed until the person confirms it ([refinement](refinement.md#firm-ticket-or-note)); never two. `--parent` places it as a sub-issue of the PRD, after `m` or first, as `sub-issue` does; a refused position creates nothing, and a PRD (`type:prd`) takes no parent. Without `--parent`, an issue that is not a PRD is created with a warning: place it with `sub-issue` ([ADR-0091](../adr/0091-every-issue-has-a-parent-prd-and-prds-are-ordered.md)) |
| `pnpm work issue comment <n> --body-file <f> [--replace]` | Comments the issue; `--replace` edits the App's newest comment with the same first line (the "Work log", a "Refinement" outcome), or posts it when there is none |
| `pnpm work issue edit <n> [--title "<t>"] [--body-file <f>] [--milestone <m>] [--label <l>…] [--remove-label <l>…]` | Edits the issue; a new `size:` label removes the others; refuses a result without milestone, or without `size:` when the issue had one |
| `pnpm work board move <n> <column> [--after <m> \| --first]` | Moves the card; refuses a column the board does not have. `--after <m>` leaves it right after the card of `m`, `--first` first in the column; with neither, a move into `Ready` or `Backlog` leaves it where the agreed order puts it ([order](#order)), not at the end (the order cannot be read: it moves and warns). Refuses, before moving anything, an `m` that is not on the board, is in another column or is `n` itself; nothing when the card is already there. The position is the one of the board's GitHub view |
| `pnpm work board sort <Ready\|Backlog>` | Puts that column in the agreed order: the PRDs of the chain, each followed by its sub-issues, then the cards of the PRDs without order (`work.unorderedPrds`) and any other card, as they were. It only moves what is out of place, so a second run moves nothing; if a move fails it says how far it got and the run is repeated |
| `pnpm work block <n> --by <m> [--remove]` | Marks `n` as blocked by `m`; nothing when it already is. `--remove` removes that "blocked by", to reorder the chain of PRDs; nothing when `n` is not blocked by `m` |
| `pnpm work sub-issue <prd> <n> [--after <m> \| --first]` | Adds `n` as a sub-issue of the PRD; refuses when `n` has another parent. `--after <m>` puts it right after the sub-issue `m`, `--first` first; when `n` is already a sub-issue of that PRD it only moves it, and nothing when it is already in place. Refuses, before writing, an `m` that is not a sub-issue of the PRD or is `n` itself |
| `pnpm work resume [n]` | Put the `ticket` folder on the ticket's branch ([the ticket folder](#the-ticket-folder)) and print the reading order of [progress](progress.md); refuses with uncommitted changes in that folder |
| `pnpm work next [--json]` | The next ticket by the agreed order ([order](#order)): the first open sub-issue of the first open MVP PRD with no open blocker; says when it is not refined yet (Backlog) or another column holds it, or that every open ordered PRD is blocked and by what. Reads only |
| `pnpm work start <n> [--refined-ok] [--out-of-order "<reason>"]` | Refuses a ticket out of order ([order](#order)), without a `size:` label, or when the refinement is old ([start](#start)). Creates the branch from an up-to-date `master` (`feature/<n>-<slug>`, or `bugfix/` for `type:bug`), never with `gh issue develop` ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)), puts the `ticket` folder on it ([the ticket folder](#the-ticket-folder)), commits `.work/PROGRESS.md` there, pushes, moves the card to Build (S) or Define (M, L). The main folder stays as it is |
| `pnpm work pr [--title "<t>"] [--body-file <f>]` | On a ticket branch: runs `pnpm check`, turns `@wip(#n)` into `@issue(#n)`, removes `.work/` in one commit, pushes and prepares the PR (`PRD #`, `Ticket #`, `type:` `area:` `size:` labels). It does not open it: it writes the body to `workampo-pr-<n>.md` in the system's temp folder and prints the `gh pr create` command, with the same title and labels, that the person runs in the project folder with their account, since CodeRabbit skips PRs opened by a bot, and then the person comments `@coderabbitai review` (a repo with fewer than 10 stars gets no automatic review). A run without `--body-file` keeps a body written before. While the body's summary is still the placeholder, it stops without printing the command and asks for `--body-file <summary.md>`. Before `pnpm check`, any commit or push, it fetches `master` and counts the reviewable files of `git diff origin/master...HEAD` (without `.work/` and what the `path_filters` of `.coderabbit.yaml` exclude); over 100 it stops without printing the command: the ticket is split ([rule](../process/cycle.md#flow-by-size)). When CodeRabbit is already known not to review the PR, it warns right below the command, with the cause and the decision: its review limit is still on (the newest CodeRabbit notice among the repo's comments of the last day, all their pages, gives a wait that has not passed; it prints when it ends and the PR), or no file is reviewable (then it does not ask for `@coderabbitai review`). Run again once it is open (by the session, never by the person), it posts the "Plan" and "Progress" comments and moves the card to Review |
| `pnpm work close <n> [--learning "<text>"]` | Stops without closing or moving the card when the PR of the ticket's branch (the newest one) is not merged; a ticket with no PR closes as usual. Closes the issue as completed with a comment (and the proposed learning), or, when the staging job already closed it, only comments the learning; moves the card to Done, then brings the main folder's `master` up to date ([close and sync](#close-and-sync)). An unknown option fails; a learning that starts with `--` goes as `--learning=<text>` |
| `pnpm work sync` | Fast-forwards the main folder's `master` to `origin/master` ([close and sync](#close-and-sync)) |
| `pnpm work verify <n> --fresh-data\|--keep-data [--live] [--open]` | Local check of moment 2 in the `ticket` folder, on the pushed commit ([verify](#verify)); prints the app's URL, `--open` opens it; `--pull` updates a running check |
| `pnpm work run --fresh-data\|--keep-data [--live] [--open]` | The same check on the folder it is launched from, as it is, with no ticket: the `ticket` folder at any commit, branch or none, or the main folder's `master`; uncommitted changes included; prints the app's URL, `--open` opens it ([run](#run)) |
| `pnpm work review <pr> [--wait]` | Step 8 ([review](#review)): says whether CodeRabbit or CodeQL is still reviewing (`--wait` re-checks every 30 s, up to 20 min), then lists its unanswered threads and the findings of its latest review body, and the round |
| `pnpm work review <pr> --reply <id> --commit <sha> --text "<t>"` | Answers the thread "Fixed in <sha>: <t>"; refuses if the commit is not on the PR on GitHub. `--not-applicable "<reason>"` instead answers "Not applicable: <reason>" |

## GitHub writes

The agents create, edit and comment issues, move cards, mark "blocked by" and add sub-issues only with these verbs, never with `gh` or a temporary script: the deny rules of `.claude/settings.json` stop `gh issue create`, `gh issue edit`, `gh issue comment`, `gh pr create`, `gh project`, and `gh api` with a method, a GraphQL mutation, or a body (`-f`, `-F`, `--field`, `--raw-field`, `--input` on a `repos/` path). Reads with `gh` (`gh issue view`, `gh pr view`, `gh api` without a method or a body, a GraphQL query) stay allowed, except `gh project`, denied whole: the board is read with `pnpm work status`. Other writes (`gh issue close`, `gh pr comment`) are not denied. The rule is a guardrail for the usual command, not a boundary: that stays the App token and the rulesets ([ADR-0041](../adr/0041-agent-boundaries.md)).

Every verb acts as the App, takes `--dry-run` and `--json` (one compact JSON object), and refuses a title, body or comment with a closing keyword before `#n` ([traceability](traceability.md)), a machine path or a local folder name, or an item of the "No entra" list: it names every problem and writes nothing.

## Identity

Everything that writes refuses to run unless:

- git's `user.email` is the project's noreply address ([bootstrap](../process/bootstrap.md)), and
- `GH_TOKEN` is an installation token of the agents' App for this repo.

`pnpm work` always acts as the App, whoever launches it ([ADR-0041](../adr/0041-agent-boundaries.md)): when `GH_TOKEN` is missing it gets one with `node scripts/github/app-token.mjs`, and if it cannot, it stops and says so. It never falls back to `origin`, which goes over SSH with the person's key, nor to the person's `gh` login. `help` and `run` need no token.

The error names the command that fixes each problem. Pushes with a token go to `https://github.com/<repo>.git`, never to a remote; the token travels as an HTTP header in the environment of that one `git push` (`GIT_CONFIG_*`), never in its arguments, a log or an error.

## What it reads

- `status`, `inbox` and `resume` take the progress from `.work/PROGRESS.md` or the PR's latest "Progress" comment.
- Only comments by the project account (a user) or `workampo-agents[bot]` (a bot) count: anyone can comment on a public repo, so a stranger's comment never reaches an agent.
- The board needs the `project` scope of `gh` (`gh auth refresh -s project`); without it, the commands warn and the card is moved by hand.

## Start

Before creating the branch, `pnpm work start <n>` checks the [order](#order), then that the ticket's refinement still holds ([refinement](refinement.md#before-starting)). It reads the date of the issue's "Refinement" comment (its last edit, else its creation) and stops when:

- there is no "Refinement" comment; or
- a `master` commit after that date touches a path the issue body names.

Until launch the comment's age alone never stops it ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), pre-launch mode). It says which of the two applies and what to review: that the [Definition of Ready](../process/definition-of-ready.md) still holds, that the files and docs of the "Context" still say the same, and that the size still fits. After that review, `pnpm work start <n> --refined-ok` goes on and updates the comment's date. If something changed, the ticket is updated and the person confirms before starting. Code: [`scripts/work/refinement-age.mjs`](../../scripts/work/refinement-age.mjs).

### Order

The order of PRDs and tickets is GitHub's ([ADR-0091](../adr/0091-every-issue-has-a-parent-prd-and-prds-are-ordered.md)): between PRDs, the chain of "blocked by"; inside a PRD, the order of its sub-issues. On a new branch, before the refinement check and before any write, `start` refuses the ticket, naming every problem, when:

- the ticket has an open "blocked by";
- its PRD (the ticket's parent, else the body's "PRD #N") has an open "blocked by";
- an earlier sub-issue of its PRD is still open;
- its PRD is `Post-MVP` while a PRD of the `MVP` milestone is open.

The PRDs without order, Mantenimiento and Diferido técnico, are listed in `work.unorderedPrds` of `project.yaml`: their own blockers and the order of their sub-issues are not read, and they never count as open MVP PRDs. The milestone rule still counts for them: a ticket of Mantenimiento (milestone `MVP`) starts at any time; one of Diferido técnico (`Post-MVP`) still needs the MVP closed. A ticket with no PRD is started with a warning and only its own blockers count; a ticket that is not among its PRD's sub-issues (the PRD came from the body's "PRD #N") is started with a warning too: its place is not checked, the PRD's blockers and the MVP rule still are. Only a 404 on the ticket's parent means "no parent": any other failed read, of the parent or of the order, refuses `start` before the branch is created. Re-running `start` on a started ticket never checks the order.

To start it on purpose, `pnpm work start <n> --out-of-order "<reason>"` goes on and the App comments the reason and the skipped problems on the issue ("Out of order"); the reason passes the write rules ([GitHub writes](#github-writes)). With nothing out of order, `--out-of-order` writes nothing and says it is not needed.

`pnpm work next` reads the same order: among the open PRDs not in `work.unorderedPrds`, those of `MVP` (or of `Post-MVP` when no MVP one is open) with no open blocker; with several, it warns that the chain has several heads and uses the lowest number. It prints the first open sub-issue of that PRD with its board column: in Ready, it is the next ticket; in Backlog or with no card, it must be refined first. When every open ordered PRD has an open blocker it says so, naming each (`every open ordered PRD is blocked: #10 by #9`; `--json` gives `blocked: [{ prd, by }]` with `prd` null), unlike "No ordered PRD is open.". The open PRDs are read in full, page by page; the blockers and sub-issues it reads are only those of the configured repository (a number alone is no identity across repositories). The order is changed with `sub-issue --after` or `--first` and `block` (`--remove`). The board's Ready and Backlog columns show the same order: `board move` places a card in it and `board sort` restores it (the order is the one [`scripts/work/order/ticket-order.mjs`](../../scripts/work/order/ticket-order.mjs) reads: MVP PRDs before Post-MVP, blockers first, lowest number among the free ones).

At the end, `start` and `resume` print under "Read:" what the session reads, as line ranges (`path:start-end Section`) instead of whole files: the sections of `cycle.md`, `work.md` and `orchestrator.md` that the ticket's size needs, the "General" section of `learnings.md` and the section of each `area:` label that has one. Code: [`scripts/work/reading/reading.mjs`](../../scripts/work/reading/reading.mjs).

## The ticket folder

Folders outside the repo have a logical name ([ADR-0081](../adr/0081-coordinator-and-ticket-folder.md)). Scripts and docs use the name, never a path or a folder name. Code: [`scripts/workspace/workspace.mjs`](../../scripts/workspace/workspace.mjs).

| Name | What |
|---|---|
| `ticket` | The one folder where tickets are worked and checked: a linked worktree of the repo, reused by every ticket |
| `prototype` | The design prototype viewer ([ADR-0031](../adr/0031-ui-ux-designer.md)), served by `pnpm prototype` |
| `reference` | The previous project's code, read-only ([reuse note](../notes/reuse-from-previous-project.md)) |

- **Defaults** in the `workspace` section of [`project.yaml`](../../project.yaml), each a path relative to the repo's main folder (the folder of the main worktree, also when a command runs in the `ticket` folder). `pnpm check` validates them.
- **Another path on one machine**: `workspace.local.yaml` in the main folder, git-ignored, with only the names that change. A relative path, from the main folder, to a folder outside it; an unknown name, an absolute path, a path into the main folder or a segment ending in a dot or a space is an error that names the file:

  ```yaml
  workspace:
    ticket: ../another-folder
  ```

- Keep the `ticket` folder inside the folder covered by the per-folder git identity ([bootstrap](../process/bootstrap.md)): the default path, next to the main folder, is.
- `pnpm work start` and `resume` put it on the ticket's branch: if it is missing they create it with `git worktree add`; if it is on another branch with uncommitted changes they refuse, else they `git switch`. Then `pnpm install`, since another branch can need another `node_modules`; `start` runs it also when the folder is already on the branch, so a failed install is redone. They refuse while the main folder is on that branch (git checks out a branch in one worktree only), and when the folder is not a linked worktree of this repo (the main folder through a link, or another repo).
- `pnpm check` fails when a tracked file names an absolute machine path or a local folder name: a drive-letter path, a path inside a home folder (under `Users` or `home`), a `workspace` path, or a folder name that differs from its logical name ([`scripts/docs/local-paths.mjs`](../../scripts/docs/local-paths.mjs)). The paths come from `project.yaml` and, on the person's machine, from the local file too, so the pre-commit also catches those; CI has only the defaults. `project.yaml` may name its own folders, never a machine path.

**Once per machine, after the merge of ticket 262** and before the next `pnpm work start`: the former verify folder becomes the `ticket` folder, so the disk use stays the same. From the main folder:

1. `git worktree list`, to see the former verify folder's path.
2. `git worktree move <former verify folder> <ticket folder>`, with the `ticket` folder's path from `project.yaml` (or the local file).
3. `pnpm install --force` in the new folder: pnpm's links still point at the old path ([learnings](../learnings.md#general)).

## Verify

`pnpm work verify <n> --fresh-data | --keep-data [--live] [--open]` prepares the person's local check of a ticket. Code: [`scripts/work/verify/verify.mjs`](../../scripts/work/verify/verify.mjs).

1. Refuses if the ticket has no branch, if something already listens on `http://127.0.0.1:8787` (one check at a time), or if neither `--fresh-data` nor `--keep-data` is given: it stops before touching anything and says to choose one.
2. Runs in the [`ticket` folder](#the-ticket-folder), where the ticket is worked, and never creates it nor changes its branch. Before touching anything it refuses when the folder is missing (`pnpm work start <n>` creates it), is on another branch, has uncommitted changes, or its commit is not the one pushed on the branch (`git fetch`, then `HEAD` against `origin/<branch>`; a failed fetch also refuses, and `--dry-run` fetches nothing): the person checks exactly what was pushed. Before writing the check mark and starting the servers it checks again that the folder is still at that commit with nothing uncommitted.
3. `pnpm install` there, builds the SPA (`apps/web/dist`, which the Worker serves), then the database in `apps/api/.wrangler/verify`:
   - **`--fresh-data`** deletes it, applies the migrations and runs the seed.
   - **`--keep-data`** keeps the previous one, also from another ticket (the folder and its git-ignored database stay between tickets), so a fix can be checked on the data already created, and applies only the migrations not yet applied. It keeps a database only if its seed finished (a `.seeded` mark written after the seed); otherwise, or with no previous database, it refuses before touching anything and says to run with `--fresh-data`: the database choice is always explicit. It also refuses, without starting a new database on its own, when the kept database has migrations the branch does not have, or when a new migration does not apply to the kept data; it then says to run with `--fresh-data`.

   These steps and the app run the branch's own code, so they get no credential environment variables: every `GH_*`, `GITHUB_*`, `BOARD_*`, `CLOUDFLARE_*`, `SENTRY_*` and `UPTIMEROBOT_*` variable, and any name with `TOKEN`, `SECRET`, `PASSWORD`, `PASSWD`, `CREDENTIAL`, `PRIVATE` or `_AUTH`, or ending in `_KEY`, in any case, is blanked. It is a deny list: an allow list would also cut the system variables pnpm and wrangler need on Windows. Only environment variables are cleared: the processes can still read files the user can read, such as local credential stores.
4. Starts `wrangler dev` in the background on port 8787 (log: `apps/api/.wrangler/verify.log`), waits for `/health` and prints the app's URL, `http://127.0.0.1:8787/`. It opens no browser, and never `/health`, which only tells the script the app is up; **`--open`** opens that URL (the person, 2026-12-05).
5. Prints the verification list: the issue's "Work log" comment, or else the PR's latest "Progress" comment, only by trusted authors.

**`--live`** also starts Vite's dev server with HMR, which proxies `/api` to `wrangler dev`, and prints the SPA's URL there, which `--open` opens (log: `apps/api/.wrangler/verify-web.log`). Vite runs with `--strictPort` on `http://localhost:5173`: if something already listens there, `--live` refuses before touching anything. It does not go through the Worker (no CSP headers) nor measure the bundle, so the last pass before the PR is a normal `verify`, on the built SPA.

**`pnpm work verify <n> --pull`**, with a check running, checks that the running servers serve the code pushed on the same branch: the servers run the `ticket` folder itself, so nothing is checked out, installed, built, migrated or restarted, and the database is not touched. It refuses when the running check is another ticket or branch, or a [`run`](#run) (each full run of `verify` or `run` records its folder, ticket, branch and commit in one mark, `workampo-check.json` in the git folder the main and `ticket` folders share, so a server started from the other folder is never taken for this one), and with the same refusals as step 2 (uncommitted or unpushed code). Vite reloads the SPA (with `--live`) and wrangler restarts the API. It warns when the lockfile or the migrations changed since the full run's commit, since those need a full run. Without `--live` the SPA stays the built one, so only the API code changes.

It prints the command that stops the servers: `taskkill /PID <pid> /T /F` on Windows, `kill <pid>` elsewhere. The folder stays for the next ticket.

## Run

`pnpm work run --fresh-data | --keep-data [--live] [--open]` runs the same check as [verify](#verify) on the folder it is launched from, as it is: in the [`ticket` folder](#the-ticket-folder), the ticket in progress or whatever it holds (any commit, also with no branch); in the main folder, its `master`, to try `master` while the `ticket` folder is busy. It is not tied to a ticket, so it is a command of its own and not an option of `verify`, which is a ticket's check of moment 2 (the person, 2026-12-04). Code: `run` in [`scripts/work/verify/verify.mjs`](../../scripts/work/verify/verify.mjs), which shares its steps with `verify`.

- **No ticket**: it takes no issue number, does not look at the branch, runs no `git fetch` and does not require the code to be pushed. Uncommitted changes are served too, with a warning.
- **The same steps as `verify`**: `pnpm install`, the SPA build, the database in `apps/api/.wrangler/verify`, the app on port 8787 and, with `--live`, Vite with HMR on port 5173; then the app's URL (opened only with `--open`) and the command that stops the servers.
- **Each folder, its database**: the one in that folder's `apps/api/.wrangler/verify`. In the `ticket` folder it is the one `verify` uses, so `--keep-data` works across `run` and `verify`; in the main folder `--keep-data` does not see the `ticket` folder's data. One check at a time: both use port 8787.
- **The main folder stays clean**: the install, the build and the database write only git-ignored files, so `git status` stays clean for `pnpm work sync`.
- **The same refusals, before touching anything**: the database choice is required, `--keep-data` needs a complete database, and it refuses when port 8787 (or 5173 with `--live`) is taken. No credential environment variable reaches the install, the seed or the app (step 3 of [verify](#verify)).
- **No verification list**, since there is no ticket: it prints the commit it serves, the branch or "no branch", and whether there are uncommitted changes.
- **No `--pull`**: the servers already run the folder itself, so wrangler and Vite (with `--live`) reload what changes in it. Its check mark names no ticket, so `verify <n> --pull` refuses it.

## Close and sync

`pnpm work close <n>`, after the merge, and `pnpm work sync`, on request (the product and delivery sessions run it before researching or reviewing), bring the main folder's `master` up to date. Code: [`scripts/work/sync/sync.mjs`](../../scripts/work/sync/sync.mjs).

- Only when the main folder is on `master` with no uncommitted changes, and only a fast-forward to `origin/master` (`--no-overwrite-ignore`: an ignored local file where master adds one stops it; fetched first: with `GH_TOKEN` over HTTPS with the token header, else from `origin`).
- Otherwise it changes nothing and says why: another branch, uncommitted changes, or a local `master` with commits `origin/master` does not have. It never merges, resets, stashes or discards.
- `close` does it also when the issue was already closed (the staging job closes tickets in pre-launch mode; the session runs `close` only once the issue is closed, for the learning and this update, or when the person accepts a false alarm); `--dry-run` prints the commands.

## Review

`pnpm work review <pr>` serves the review loop of step 8 ([cycle](../process/cycle.md#pr-review)):

- **Waiting**: it reads the check runs named `CodeRabbit` and `CodeQL` on the PR's head commit (or commit statuses of those names). Not completed counts as still reviewing; a missing `CodeRabbit` too, a missing `CodeQL` not (not every change runs it). After an `@coderabbitai review` request by the person or the App, CodeRabbit counts as still reviewing until it answers it, and it answers by submitting a review with a body after the request (it edits its summary and posts no new comment, so none is expected), by one of the older markers in a new comment ("Review finished", "Review skipped", "No actionable comments") or by a rate-limit notice; an empty review is a reply in a thread, not an answer. Without `--wait` it says so and exits 0; with `--wait` it re-checks every 30 s and fails after 20 minutes.
- **Listing**: only the reviewers' own comments count: CodeRabbit (`coderabbitai[bot]`), CodeQL (`github-advanced-security[bot]`) and the person's account; anyone else may comment on a public repo. A thread is listed until the agents' App replies, and again when the person replies after it, as `<id> <path>:<line> · <reviewer> · <severity> · <title>`. A new reviewer is one more entry in the reviewers list of `scripts/work/review/review.mjs`. From the latest CodeRabbit review with a body (an empty review is a reply in a thread) it lists each item of its sections ("Nitpick comments", "Outside diff range comments", "Minor comments"…), each item under "Actionable comments" that links to no inline thread (the newer body, in either of its layouts, with the title as bold text or as a link and the place as `path` and `lines n` or as `path:a–b`: `Actionable comments: <path>:<line> · <severity> · <title>`; an item that links to a `#discussion_r<id>` is an inline thread, which the thread listing already covers, answered or not) and the names of the failed pre-merge checks. The reviewers' prompts for agents, code blocks and HTML are never printed.
- **Round**: the number of CodeRabbit reviews on the PR; from the third it warns that what is left goes to an issue with a milestone. With no review (the review limit, and too many files told after the last review, also after earlier ones: the latest push is not reviewed), it names why CodeRabbit did not review, from the newer of its newest notice comment and the title of its check run on the head (the time a limit's wait counts from is that comment's or that check's); none is a clean round: a PR opened by a bot ("Bot user detected"); too many files ("Too many files"), with the count and the limit of 100, which never resets and asks to split the PR; its plan's review limit (check "Review rate limited", or "Review limit reached", "Rate limit exceeded"), with the time it can be asked again when CodeRabbit states the wait (minutes, hours), or that it does not say; any other "Review skipped" or "Action not completed" notice, or a check concluded as skipped with a title of no known cause, quoted on one line, never a guessed cause. The check "manual review required" before any review is not a skip: it says the person has not yet commented `@coderabbitai review`. What follows from the ticket's size ([cycle](../process/cycle.md#pr-review)): in S or M, for a bot, the limit or an unknown notice, CodeRabbit's review is not needed (CI green, no open CodeQL alerts and a clean `spec` pass are enough) and the time is only information; in L, or when the size cannot be read from the head branch's ticket, a line "Stop: the person decides:" between skipping CodeRabbit on this PR and waiting (with the time when known). Too many files is that stop on every size, with splitting the PR.
- **CodeQL alerts**: every open alert of the PR's merge ref, also those CodeQL does not post as a thread on a diff line, as `<number> <path>:<line> · <severity> · <rule>`. It needs the App permission "Code scanning alerts: read"; without it the report says the alerts were not read.
- **Replying**: `--reply` with `--commit` posts only if the sha (7 to 40 hex) starts one of the PR's commits on GitHub, so a reply never cites a commit that failed or was not pushed. A reply needs the agents' App token in `GH_TOKEN`, so it never goes out as the person; without it nothing is posted. It never resolves the thread. `--dry-run` prints the reply instead. A finding that lives only in the review body has no thread and no id: it is answered by fixing it in the round's push and citing that commit in the "Progress" comment ("Done in this step"), or, when it does not apply, by saying why there; the report says so under the findings.

The observation window that closes tickets after the prod deploy is not part of `pnpm work`: [deploy runbook](../runbooks/deploy.md#release-observation-window). In pre-launch mode ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)) the staging job closes them and the window only comments on each production batch.
