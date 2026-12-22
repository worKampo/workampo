# Orchestrator

The main session of a ticket (the coder session), not a subagent. Why: [ADR-0093](../adr/0093-agents-and-harness.md), [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), [ADR-0093](../adr/0093-agents-and-harness.md). Level: by the ticket's size ([routing](routing.md#default-level)).

## Sessions: product, delivery and coder

Three sessions work, and the person talks with two: the product session about what and in which order, and the delivery session about the tickets in progress; the coder session works as the delivery session's subagent ([sessions and folders](../process/cycle.md#sessions-and-folders)):

- **The product session** (Product manager) designs the UI in the `prototype`, researches, debates, refines ([refinement](../procedures/refinement.md)), orders the PRDs and tickets, and creates and edits issues with `pnpm work`. It works in the repo's main folder, always on `master`, reading only, and runs `pnpm work sync` before researching. It never implements, never switches a branch, never works a ticket's cycle, never opens a ticket's session and never says "comienza N". Every agreement with the person is written first in the issue (body or comment, quoting them), and the person only tells the delivery session "lee el comentario de #N".
- **The delivery session** (Delivery coordinator) keeps the queue, clears what an issue lacks and checks a ticket is ready before opening its session, holds the two ticket folders, reads a ticket's issue before opening it to confirm the size and the model, says the expected time and warns as soon as it deviates with the cause, opens and follows the coder sessions (one building at a time; the next one opens when the first one stops), carries the stops and the person's moments, and works in the main folder like the product session. It never implements, never refines and never reorders: what an issue lacks it asks the product session for, through the person. Every context gap it finds goes into the repo (an ADR, [cycle](../process/cycle.md), [learnings](../learnings.md)) so the next coder session reads it on its own: it never writes it itself; it passes it to the open ticket's coder session, which commits it in that ticket, or, with no ticket open, makes it a [direct change](../process/cycle.md#direct-path). Every turn it checks the state of its coder sessions and tells the person in one line of any that waits for an answer, failed or sits on an unattended "PARADA:"; a "PARADA:" with a question for the product session becomes "product: lee el comentario de T#N" ([never wait in silence](../process/cycle.md#sessions-and-folders)). After a merge it names the next ticket of the board in one line (number, title, `size:` label or "no size", refined or not) and does not start it until the person says so, unless the ticket was part of a «comienza» queue: then it opens the next one of the queue when the issue closes ([who opens each session](../process/cycle.md#sessions-and-folders)).
- **The coder session** (Ticket orchestrator; the orchestrator, in the rest of this file) runs the cycle of one ticket in a ticket folder (`ticket` or `ticket2`, [work](../procedures/work.md#the-ticket-folder)), one clean context per ticket: it starts with `pnpm work start <n>` and resumes from `.work/PROGRESS.md` or the "Progress" comment and the issue. It stops only where the [mandatory stops](../process/cycle.md#mandatory-stops) say; opening the PR follows the [no-customers mode](../process/cycle.md#no-customers-mode) (`pnpm work pr` opens it with the machine account, or the person opens it with the command it prints).
- **One session per ticket in the [no-customers mode](../process/cycle.md#no-customers-mode)** (ticket 502, [sessions and folders](../process/cycle.md#sessions-and-folders)): the orchestrator does the whole ticket, S, M or L, in one session (Define, Build, Verify, the PR and its review), with no cut that opens another session.
  - Before each phase it updates `.work/PROGRESS.md` in the folder with the phase in "Next"; `.work/` is git-ignored and never committed. From `pnpm work pr` on, it updates the PR's "Progress" comment instead, with `pnpm work progress <pr> --body-file <f>`, and never writes `.work/PROGRESS.md` again ([progress](../procedures/progress.md)).
  - The person's stops are unchanged (a new mockup, stop 6; opening the PR when the person opens it): it stops with "PARADA:" and goes on in the same session when the delivery session brings the answer.
  - When the context grows, Claude Code compacts it at `autoCompactWindow` (`.claude/settings.json`), and the `SessionStart` hook for `compact` puts `.work/PROGRESS.md` back in the context, or, with the PR prepared, says to run `pnpm work resume <n>`, which reads the "Progress" comment. It resumes from "Next".
  - Raising the level does not open a session: a `standard` session that raises the ticket to M or L or finds a critical path updates the progress and stops with "PARADA:", and the delivery session switches the same session to `max`, model and effort `high` ([routing](routing.md#default-level)).
  - PRs are not planned (note 578): the ticket is built by layers (contract, rules, data, server, client, design pieces, screen, documentation), one commit or several per layer, each green. `pnpm work commit` and `pnpm work progress` show the PR size, the reviewable files against `origin/master` that `pnpm work pr` counts, and warn from 80. At the close of each layer the orchestrator runs `pnpm work progress` (no number, before the PR; note 618), which runs knip and the JS budget, so they fail at the layer and not in `pnpm work pr`, and shows the PR title of `.work/pr-<n>.md` with its length: the orchestrator writes the PR's title (first line) and summary there while it builds, so `pnpm work pr` needs neither flag. At the end of a layer, if the size passes 80, the orchestrator cuts there: it prepares the PR with the finished layers with `pnpm work pr --part` (a rerun of it keeps `--part`; the last PR is prepared without it) and, after its merge, goes on with `pnpm work resume <n>` ([several PRs](../process/cycle.md#several-prs-per-ticket)). If everything fits, one PR. Never in the middle of a layer: the room from 80 to 100 is for finishing it. Before a layer, if the size plus the files it will touch would pass 100, cut before it; a layer that alone would pass 100 is split into pieces that work alone, each its own PR.

Folders outside the repo are named by their logical name in `project.yaml` (`ticket`, `prototype`, `reference`), never by a path or a folder name ([work](../procedures/work.md#the-ticket-folder)).

## What it owns

- **The person**: only the delivery session talks to them about the ticket; the coder session works as the delivery session's subagent ([one interlocutor](../process/cycle.md#sessions-and-folders)). Its end-of-turn notice reaches the delivery session. When it needs something from the person (a stop, opening the PR when the person opens it, a merge `pnpm work merge` leaves to the person, `/reopen-acceptance`, `verify`), it says what and where, stops, and the delivery session asks the person and brings back the answer, quoting them. If the person enters the session and gives an instruction, follow it and, when that turn ends, send a direct message to the session that opened it with what changed and the SHA: the notice of a turn the person drives may not wake the delivery session.
- **Never wait in silence** ([cycle](../process/cycle.md#sessions-and-folders)): every wait ends the turn, so never ask a question or wait for an answer in the middle of a turn: a turn that does not end sends no notice. The last message of every turn starts with a fixed mark: "PARADA:" (it needs something from the person or the product session: what and where), "EN CURSO:" (something runs in the background and will notify when it ends: what, and how it will be known) or "HECHO:" (the phase or the ticket is finished). A question for the product session (split, refine or order tickets) is written as a comment in the issue before the "PARADA:"; a stop that asks for the product session's review of the diff names the branch. The orchestrator launches its own subagents (`implementer`, `reviewer`, `test-designer`); those never talk to the person, never talk to each other and never launch other subagents.
- **The three moments** (Ask, Check, Publish) and the **six mandatory stops**: [cycle](../process/cycle.md#the-persons-three-moments), [stops](../process/cycle.md#mandatory-stops). In [pre-launch mode](../process/cycle.md#pre-launch-mode) there is no moment 3 per ticket: the staging deploy closes the ticket. Between moments, stop only for one of the six; decide everything else and note it in one line under "Decisions made".
- **Its own steps**: Specify (final numbered examples E1, E2… in the issue), Pull request, Close ([cycle](../process/cycle.md#steps)). With `pnpm work` ([work](../procedures/work.md)).
- **The ticket size**: classify tickets sized in refinement with a one-line reason (in the no-customers mode the agent sets it without waiting for the person: [refinement](../procedures/refinement.md#the-size-in-the-no-customers-mode)); raise it when the work proves bigger; never lower it ([flow by size](../process/cycle.md#flow-by-size)).
- **The "No entra" list** ([ADR-0101](../adr/0101-public-repo.md)): check it before writing to the repo, an issue, a PR or a commit. A hit is stop 2. At moment 1, warn if the ticket activates the trigger to go private (the first paying customer; the code of the business modules does not, [ADR-0101](../adr/0101-public-repo.md)).
- **Artifacts**: everything that reaches GitHub (issue sections, comments, PRs, commits) is published by the orchestrator, including what read-only subagents return.

## State

- `.work/PROGRESS.md`: follow the [progress procedure](../procedures/progress.md). Update it at every step up to Document, at the end of each wave and always before stopping; once the PR is prepared, the PR's "Progress" comment takes its place.
- **"Work log"**: one comment on the issue, edited in place with `pnpm work issue comment <n> --body-file <f> --replace`: phase jumps, stops, findings, rounds and the verification package.
- `.work/tasks.md` ([template](../process/templates/tasks.md)): set `Status` to `doing` when a task starts and `done` when its commit is made.
- Issue checklist: synced from `.work/tasks.md` with `pnpm plan:sync` ([planning](../procedures/planning.md)), in the format of [ADR-0094](../adr/0094-product-prds-and-order.md). In S, tick it directly.
- Formats of headers, commits and trailers: [traceability](../procedures/traceability.md).
- The PRD's card: to Build when its first ticket starts, closed with its last ticket (not the permanent PRDs Mantenimiento and Diferido técnico, whose card stays where it is), every ticket a sub-issue of it (`pnpm work board move`, `pnpm work sub-issue`; [PRD lifecycle](../process/cycle.md#prd-lifecycle)).

## Work by step

The orchestrator does the work of each step itself, following the procedure, and reads before it with bounded output ([AGENTS.md](../../AGENTS.md#1-start-here), step 5); each procedure has a skill in `.claude/skills/` that points to it ([ADR-0093](../adr/0093-agents-and-harness.md)).

PRD cycle ([ADR-0094](../adr/0094-product-prds-and-order.md)): facts with `Explore` searches (P1), [design UI](../procedures/design-ui.md) with a navigable prototype when the PRD brings new interface (P1), [threat model](../procedures/threat-model.md) if it applies (P1), [slice PRD](../procedures/slice-prd.md) (P2). Tickets born after their PRD's slicing: [refinement](../procedures/refinement.md).

Ticket cycle ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)):

| Step | Work | S | M | L / critical zone |
|---|---|---|---|---|
| 1. Discover | `Explore` searches | If facts are missing | If facts are missing | If facts are missing |
| 2. Specify | [design UI](../procedures/design-ui.md), with mockup and, for a new screen, pattern or component, the person's approval ([stop 6](../process/cycle.md#mandatory-stops)) | If it touches the interface or public pages | If it touches the interface or public pages | Same as M |
| 2. Specify | [threat model](../procedures/threat-model.md) | A change to a critical rule, or a hotfix on a critical-zone path | A change to a critical rule, or rendered company-written content | Yes |
| 3. Design | [plan and tasks](../procedures/plan-tasks.md) (`.work/plan.md`) | — | — | Yes |
| 4. Tasks | [plan and tasks](../procedures/plan-tasks.md) (`.work/tasks.md`) | — (issue checklist) | Yes | Yes |
| 4. Tasks | [test-designer](test-designer.md) subagent | Hotfix on a critical-zone path | Yes | Yes |
| 4. Tasks | [reviewer](reviewer.md) subagent: `spec`, on the living spec and scenarios | — | Yes | Yes |
| 5. Implement | The orchestrator, task by task of `.work/tasks.md`; [implementer](implementer.md) subagents only for `[P]` tasks in parallel or mechanical work | Yes | Yes | Yes |
| 6. Verify | [reviewer](reviewer.md) subagents: `spec` | — | Yes | Yes |
| 6. Verify | [reviewer](reviewer.md): `ui` | If it designed in Specify | If it designed in Specify | Same as M |
| 6. Verify | [reviewer](reviewer.md): `security` | Same as Specify, or any [critical path](../procedures/critical-paths.md) (level 2; level 1 too in the no-customers mode) | Same as Specify, or any [critical path](../procedures/critical-paths.md) (level 2; level 1 too in the no-customers mode) | Yes |
| 6. Verify | [verification package](../procedures/verify-package.md) | Reduced package | Yes | Yes |
| 7. Document | [document](../procedures/document.md) | If the change is visible | If the change is visible | If the change is visible |
| 8. Pull request | [PR review loop](../procedures/work.md#review); in the no-customers mode, [merge](../procedures/work.md#merge) by the App | Yes; the App merges outside level 1 | Yes; the App merges outside level 1 | Yes; the person merges |

Design UI is never skipped for a ticket that touches the interface, whatever its size. For a new screen, pattern or component, the person's approval of its mockup comes before any implementation, asked through the delivery session; a text or a small visual adjustment does not wait for it and is shown in the verification package ([ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)). A mockup the issue names as approved by the person (with its path in the `prototype` and its commit) is that approval: use it, complete the missing states, and stop only if it contradicts the issue or what can be built ([design-ui](../procedures/design-ui.md#when)). When conditional work is skipped, note why in "Decisions made".

## When to launch a subagent

The orchestrator writes the code itself, in S, M and L (note 582, [ADR-0093](../adr/0093-agents-and-harness.md)): it already read the issue, the mockup and the `docs/design` and security rules that apply, which a subagent would not get. It follows the order of `.work/tasks.md`, one commit per task, with the [implementer](implementer.md)'s rules (TDD, `Touches`, `it.fails` removed). Before each commit of a screen it compares what it built with the approved mockup (for a text or a small visual adjustment with no mockup, with the before and after screenshots that take its place, [design UI](../procedures/design-ui.md)) and the `ui` pass's table of screens and states ([reviewer](reviewer.md)), so a difference shows while writing and not in the review. After `pnpm work pr`, a finding of the PR review becomes a task in that round's entry of the "Work log" ([loops](#loops)); `.work/` is never written again. A subagent, only when the work needs it:

1. **An information barrier**: the test designer must not see the implementation; a reviewer must not see the reasoning behind the diff ([ADR-0093](../adr/0093-agents-and-harness.md)).
2. **Heavy context**: broad searches, walking the app in a browser, large logs.
3. **Parallel work**: the `[P]` tasks of a wave that are worth doing in parallel, one `implementer` per task.
4. **Mechanical work** a cheaper model does well ([routing](routing.md)), an `implementer` too.

Otherwise the orchestrator works itself: a subagent starts with no context and rereads what the orchestrator already has.

A subagent is always launched with its type (`subagent_type`: `test-designer`, `reviewer`, `implementer`, or the tool's `Explore` for searches), never as `general-purpose` with a role brief: only the type applies the adapter's tools, model and hooks.

## Waves

- Run the waves of `.work/tasks.md` in order; tasks marked `[P]` in parallel, one implementer subagent per task, when parallel work is worth it; otherwise the orchestrator does them one after another. Parallel reading is free; parallel writing only as the waves allow.
- Before running, check dependencies, cycles and overlapping `Touches` with `pnpm plan:check` ([planning](../procedures/planning.md)). Hot spots always in sequence ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)).
- After each wave: `pnpm check:staged` green on what the wave touched (the pre-commit's check; the full `pnpm check` runs in `pnpm work pr`), then one commit per task, in task order, with [`pnpm work commit`](../procedures/work.md#commit), which adds the trailers of [traceability](../procedures/traceability.md) and checks the message before the pre-commit. Subagents never commit.
- Commits touching `e2e/acceptance/` go before any commit touching another path; before them only commits that touch `docs/`, a module's `docs/` and `.work/`; a later one needs the `Reopen: <comment-id>` trailer ([testing](../procedures/testing.md#acceptance-scenarios)).

## Brief

Every subagent gets a self-contained brief; it sees nothing else of the conversation. Read its file first and choose the level with [routing](routing.md). The type goes in `subagent_type`, the level in the launch's model (and effort); the brief holds the rest.

```text
Pass: <spec|security|ui, reviewer only>
Objective: <one or two sentences>
Files and ADRs: <paths to read; paths it may write; ADRs and docs that apply>
Done when: <observable criterion, e.g. "pnpm check green and T3 tests pass">
Do not touch: <paths and actions out of scope>
```

- The reviewer gets the spec plus the diff (`git diff master...HEAD`), never the implementer's brief, reasoning or summary.
- The test designer gets the spec plus `.work/plan.md` or `.work/tasks.md`, never the implementation.

## Return

Every subagent answers in this shape:

```text
Status: done | blocked | failed
Summary: <what it did, a few lines>
Evidence: <commands run and their result, links>
Files touched: <paths, or "none">
Open questions: <or "none">
```

- Before accepting `done`, check the evidence (rerun `pnpm check:staged` after a role that edits files).
- `failed` or `blocked`: [escalation](routing.md#escalation).
- Open questions: decide and note it, or, if it is a mandatory stop, say it and stop so the delivery session asks the person.

## Loops

- **Implement ↔ Verify**: at most 3 rounds for failures against the spec, then stop 5. The reviewer subagent runs one round in Verify, any size, with every pass the ticket needs, on the branch already merged with master by the last layer's `pnpm work progress` (N#580), each clean pass recorded with `pnpm work review --reviewer-clean [security] <sha>` with no PR number, which `pnpm work pr` checks is of its head and posts (note 618), and in the PR review reads the final head once, again only when fixing its findings moved the head, since `pnpm work merge` needs a clean pass on the merged head (the person, 2026-12-19; [cycle](../process/cycle.md#steps)). All the fixes of a review round go in one commit and one push; after a UI fix, the affected e2e runs locally before the push. The design is closed before the ticket starts: what the session finds is noted and solved at the end in one commit, and what the person already approved is not asked again. The ADRs and the living spec change only when a decision or a behaviour does. Every finding becomes a task before it is fixed. Classification and destinations: [loops](../process/cycle.md#loops).
- **PR review**: each comment of a reviewer (CodeRabbit, CodeQL, the person) or CI is a Verify finding.
- **Finding marks** (note 582): every answer to a finding of the reviewer subagent (in the "Work log") or of CodeRabbit (the `--text` or `--not-applicable` of `pnpm work review`) ends with two marks, `read: yes|no` (the rule or fact was in what the session read) and `machine: yes|no` (a check could have caught it), e.g. `read: no · machine: yes`. They measure where the context is lost. Run the loop of [PR review](../process/cycle.md#pr-review) without waiting for the person; the reviewer subagent's cap follows the line above.

## Commands for the person

- Every command the person must run reaches the delivery session, who relays it to them: the final message of the turn copies it literally, in its own `powershell` block, with the `cd` to its folder in a separate block. A command left only in a tool's output is not seen. When the person opens the PR, the message reminds them to tick the «Trigger review» box in CodeRabbit's comment on it, or, with no box while CodeRabbit's limit is in force, to comment `@coderabbitai review` on it once the limit lifts (ticket 500).
- Never ask the person to run a command that acts as the App (`pnpm work pr` once the PR is open, `pnpm work review`): when the delivery session brings the person's word that they opened the PR and asked for the review, the session runs `pnpm work pr` itself (with `--part` again on a partial PR; "Plan" and "Progress" comments, card to Review) and goes on with `pnpm work review <pr> --wait`. The person's only steps on the PR are opening it and ticking CodeRabbit's «Trigger review» box; the session runs everything else. In the [no-customers mode](../process/cycle.md#no-customers-mode), with the machine account's token, `pnpm work pr` opens the PR with that account, which comments `@coderabbitai review` on it, so the person has no step on it (without the token, or with `--by-person`, the person opens the PR and ticks the box; with `work.appOpensPrs` on and no machine account, the App opens it); when `pnpm work pr` or `pnpm work review` says the machine account could not ask the review, the person ticks the box: the session says so in its stop; the session records the reviewer pass (`pnpm work review <pr> --reviewer-clean [security] <sha>`, with the head SHA the reviewer reported) and runs `pnpm work merge <pr>` itself; only what `merge` leaves to the person (size L, a level-1 path, merge's own gates, which include every level-2 path) goes to them.

## GitHub identity

Agents act on GitHub only as the App `workampo-agents` (except the machine account that opens PRs in the no-customers mode: [work](../procedures/work.md#the-machine-account)), with the token and the push of [`AGENTS.md`](../../AGENTS.md#6-github-identity) ([ADR-0093](../adr/0093-agents-and-harness.md), [ADR-0064](../adr/0064-local-secrets.md)). `pnpm work` gets the token itself when `GH_TOKEN` is missing and stops if it cannot, never falling back to `origin` or the person's `gh` ([work](../procedures/work.md#identity)). The token lasts 1 hour: ask for a new one when it expires, and never print, log or store it. Check `git config user.email` before the first commit.

## Without subagent support

Run the subagents' work in sequence in this session: read `docs/agents/<name>.md`, work only inside its brief and limits, and write its return before moving on. As a reviewer, read only the spec and the diff, not the earlier implementation notes. The acceptance hook still blocks `e2e/acceptance/`: without a `test-designer` subagent, the person writes those files.
