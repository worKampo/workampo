---
status: accepted
date: 2026-12-11
related: [13, 16, 20, 21, 23, 33, 34, 37, 39, 42, 43, 44, 52, 56, 60, 67, 68, 80, 81, 83, 84, 91]
---

# ADR-0092: The ticket cycle, branches and flow by size

## Context

Consolidation of the first topic of the batch in [ticket 400](https://github.com/worKampo/workampo/issues/400), by the rule of [ADR index](README.md) ("Consolidating", ticket 399). It holds everything still in force of [ADR-0013](archive/0013-ci-cd-with-github-actions.md), [ADR-0020](archive/0020-ticket-lifecycle.md), [ADR-0023](archive/0023-branching-and-deployment.md), [ADR-0042](archive/0042-traceability.md), [ADR-0052](archive/0052-living-specs-only-and-flow-by-size.md), [ADR-0067](archive/0067-ticket-branches-not-linked.md), [ADR-0068](archive/0068-close-tickets-without-a-release.md), [ADR-0083](archive/0083-pre-launch-mode.md) and [ADR-0084](archive/0084-ui-design-approval-in-every-ticket.md), with their Updates applied. They are in the [archive](archive/README.md): read this one, not them. What belongs to another topic is not carried: the agents, sessions and the harness ([ADR-0021](archive/0021-orchestrator-and-subagents.md), [ADR-0080](archive/0080-agent-harness.md), [ADR-0081](archive/0081-coordinator-and-ticket-folder.md)), and PRDs, slicing and the board ([ADR-0034](archive/0034-prds-slicing-and-ticket-format.md), [ADR-0091](archive/0091-every-issue-has-a-parent-prd-and-prds-are-ordered.md)); they are consolidated by the next tickets of the batch.

Inspired by spec-driven development (GitHub Spec Kit, Kiro): **spec → plan → tasks → implement**. The person defines and checks results; they do not review all the code. The day-to-day rules (the steps table, the stops, the loops) live in [cycle](../process/cycle.md) and the procedures; this ADR keeps the decisions and their why.

## Decision

### 1. The person intervenes at three moments, the same in every size

Between them the agent works alone and stops only in the closed list of [mandatory stops](#3-mandatory-stops). Size decides how much work and automatic review there is before moment 2, not how many times it is the person's turn (the only exception is the UI mockup, [point 8](#8-ui-design-needs-the-persons-approval-in-every-ticket)).

| Moment 🧑 | When | What the person does |
|---|---|---|
| **1. Ask** | PRD and slicing ([ADR-0034](archive/0034-prds-slicing-and-ticket-format.md)); a ticket born after its PRD's slicing, when the issue is created | Talks with the agent until everything is concrete; approves the list of tickets with their size and the numbered Gherkin examples (E1, E2…) of all the tickets at once |
| **2. Check** | PR open, CI green and reviews addressed | Follows the test list locally (`pnpm work verify <n>`) and looks at the code pointed out; approves the PR (merge) or returns findings |
| **3. Publish** | Staging smoke green | Tests in staging only what is marked "Only verifiable in staging" and promotes to production. **Suspended until launch** ([point 7](#7-pre-launch-mode-until-the-first-real-users)) |

### 2. Eleven steps, shortened by size

Stages and steps: Define (1 Discover, 2 Specify, 3 Design, 4 Tasks), Build (5 Implement, 6 Verify, 7 Document), Deliver (8 Pull request, 9 Staging, 10 Release), Learn (11 Close). The table with who does what is in [cycle](../process/cycle.md#steps). Rules that hold for all:

- **Examples frozen from moment 1**: if the implementation or the person's check contradicts them, it is stop 1, the person approves the affected examples again and their scenarios are reopened.
- **Failing tests first**: the tests of the first wave are committed as expected failures (Vitest `it.fails`) so `pnpm check` and pre-commit stay green; the implementer removes the mark when implementing. Acceptance scenarios do not run in pre-commit nor count for the per-wave green; they must be green in `pnpm work pr` and in CI.
- **Implement ↔ Verify loop**: at most 3 iterations for failures against the spec; then stop 5. Rounds opened by the person at moment 2 do not count, but are recorded in the "Work log" comment.
- **Findings** (from the agent, CodeRabbit, CI or the person): a failure or an adjustment within scope becomes a new task (in `tasks.md` or, with the PR open, in the issue checklist) → Implement → Verify; a scope change goes back to moment 1 or becomes a new issue. Nothing is fixed without a task.
- **Verify runs locally `pnpm check` and only the ticket's acceptance scenarios, by `@id`** (none if the ticket adds or edits no example); the whole e2e suite runs once, in the PR's CI (the person, ticket 186: twice per ticket cost minutes with no extra safety, and locally it is flakier).
- **Verification package**, in the "Work log" comment when reaching moment 2: how to start it (`pnpm work verify <n>`), the test list taken from the examples with the seed accounts, what was checked automatically, the decisions made (one line each), what was not done or is "Only verifiable in staging", and 2 to 5 places of code worth looking at (permissions, queries with `tenant_id`, migrations). A long test list means the ticket was too big: it is cut finer and becomes a learning.
- **Local first, staging for the real platform**: acceptance is done locally (isolated branch, seed, fake login, captured emails, fake services), because rejecting there does not touch `master`; staging checks what only the real platform shows.
- **Document (step 7)**: the living-spec diff covers all the changed behaviour; help, changelog and screenshots are conditional on the change being visible, which the orchestrator decides and notes in the package (the person can correct it at moment 2).
- **PR review (step 8)**: the PR is opened by the person, with the command `pnpm work pr` prints, because CodeRabbit skips PRs opened by a bot and a seat for it is paid (ticket 130); a skipped CodeRabbit round is never a clean one. CodeRabbit refuses a second round in this repo, so the merge bar is its first round answered, the fixes pushed and CI green (ticket 249); the agent's own reviewer subagent keeps the cap of 3 rounds. The review rounds of a PR also stop at 3: what is left goes to an issue with a milestone, except an open CodeQL alert or a "No entra" finding, which are fixed first. The agent groups the fixes of each round in one push; the squash merge leaves one commit on `master`. Steps: [PR review](../process/cycle.md#pr-review).
- **Log and state**: a single "Work log" comment of the issue records phase jumps, stops, findings, rounds and the verification package; the current state is `.work/PROGRESS.md` until Document and the "Progress" comment of the PR during review ([ADR-0016](0016-procedure-harness.md)).
- **Several tickets at once** within the work-in-progress limit ([ADR-0037](archive/0037-roadmap-board-and-wip-limit.md)); the person checks them in batches.
- **Parallel tasks** (`[P]`) only when they do not depend on each other and do not touch the same files; hot spots (migrations, `package.json` and lockfile, the route registry, shared configuration) always in sequence. `pnpm plan:check` validates dependencies, cycles and overlaps ([plan-tasks](../procedures/plan-tasks.md)).

### 3. Mandatory stops

The agent stops and asks the person only in these six cases; everything else it decides and notes in "Decisions made" of the package.

1. **Ambiguity that changes behaviour**: the examples do not cover a case and there are two reasonable answers with different results for the user; or the implementation contradicts an approved example or the approved design.
2. **Something irreversible**: the contract step of a migration ([ADR-0033](0033-expand-contract-migrations.md)), deleting data, changing an API contract already in use, publishing something from the "No entra" list ([ADR-0043](archive/0043-public-repo.md)).
3. **New cost or provider.**
4. **Critical zone not covered by the spec**: session, isolation, billing or secrets.
5. **Stuck**: after 3 rounds of the Implement ↔ Verify loop, or when the attempt budget runs out; it stops with a report of where it is blocked and what it tried.
6. **UI design not approved** ([point 8](#8-ui-design-needs-the-persons-approval-in-every-ticket)).

### 4. Flow by size

The size (`size:S|M|L` label on the issue, confirmed by the person; without it the ticket is not Ready and `pnpm work start` does not start) is proposed by the slicer in P2 or, for a ticket born later, by the agent with a one-line justification when the issue is created.

| Size | Path | Automatic review |
|---|---|---|
| **S** | Moment 1 is the issue itself; issue → branch → PR, with the tasks as the issue's checklist; a bug starts with its regression test; if it touches the UI, [design UI](../procedures/design-ui.md) before implementing | CI, CodeRabbit and a reduced verification package; `ui` pass of the reviewer if it designed the UI; + `security` pass if it touches a critical zone or rendered company-written content |
| **M** | No Design and no `plan.md` (the plan fits in `tasks.md`): approved examples → living spec and acceptance scenarios → tasks → PR | + test designer (protected scenarios), `spec` pass of the reviewer, UI design and `ui` pass if it touches the UI |
| **L / critical zone** | The eleven steps, with `plan.md` | + Security section and `security` pass of the reviewer, level `max` |

Classification, the first that applies wins:
1. Touches a critical zone (session, isolation, migrations, billing, secrets), the data model, an API contract or a migration → **L**.
2. Adds or changes business rules (living-spec examples) or introduces a new interface pattern or component → **M**.
3. Otherwise → **S**: a bug that restores behaviour the spec already describes, texts, visual tweaks, chores with no behaviour change.

A bug that reveals an unwritten rule is M (it must be added to the living spec). Many S changes together are still S: size measures risk and process, not hours. A hotfix follows the S path, with the L reviewers if it touches a critical-zone path. The agent may **raise** the size at any time (it changes the label, notes it in "Decisions made" and follows the L path from the step it is at; it stops only if the reason is a mandatory stop); only the person **lowers** it. As a safety net CI fails a PR whose diff touches critical-zone paths ([critical-paths](../procedures/critical-paths.md)) when the label is not `size:L`.

**A PR has at most 100 reviewable files** (the person, ticket 354): CodeRabbit skips every PR over that and the skip is never reset. A ticket whose PR would pass it is split, each ticket with its own PR. The limit is defined in `scripts/work/coderabbit/_shared/limit.mjs`.

### 5. Branches, merge and deployment

```
feature|bugfix|hotfix/<issue>-<slug>  ← from master
  → PR to master (CI + AI review; reviews addressed)
  → moment 2: the person checks locally and approves → squash merge
  → automatic deploy to staging → smoke
       ✗ → revert on master if not fixed right away → bugfix/ → repeat
  → moment 3: the person tests what was marked → production (the same commit)
       ✗ → turn the flag off or roll back the Worker → hotfix/ → repeat, through staging
  → clean observation window → Close
```

- `master` is protected (PR required, CI green, branch up to date, the person's approval) and **always deployable**: revert before fixing on top of a broken `master`. Squash merge = one ticket, one commit, one revert. Large or risky features go behind a feature flag: deploying is not activating.
- **bugfix vs hotfix**, by urgency, not by where it is detected: `bugfix/` is a bug that did not reach production or can wait, with the normal cycle; `hotfix/` is a bug in production that affects users and cannot wait (SEV1 or SEV2, [ADR-0039](0039-operations-and-incidents.md)): first turn the flag off or roll back, then the S path, priority over everything else, **and it still passes through staging**; the person confirms it.
- **`pnpm work start` creates the branch from an up-to-date `master`, never with `gh issue develop`**: GitHub closes an issue when its linked branch is merged, and tickets 39 and 43 closed before their observation window ([ADR-0067](archive/0067-ticket-branches-not-linked.md)). The PR is related to the issue by `Ticket #N` in its body.
- **Findings after the merge** (the code is already in `master`; nothing goes back to the ticket branch):

| Finding | In Staging | In Release |
|---|---|---|
| Serious failure | Revert in `master` if not fixed right away, `bugfix/`, full cycle; not promoted meanwhile | Flag off or Worker rollback, `hotfix/` (confirmed by the person) |
| Minor failure or adjustment | The person decides: it blocks (`bugfix/` before production) or is a new issue | New `bugfix/` issue, normal cycle |
| Scope change | New issue | New issue |
| Environment failure | Fix the configuration without touching code and note it in the runbook | Same |

- **Observation window in Release**: a scheduled check reviews Sentry, Worker metrics and SLOs ([ADR-0039](0039-operations-and-incidents.md)); clean, the ticket moves to Close; if not, the person is notified. Its duration is in the [deploy runbook](../runbooks/deploy.md#release-observation-window).
- **Closing**: the ticket is closed by the workflow, never by the agent's `pnpm work close`, which only runs once the issue is already closed, to leave the learning and bring `master` up to date. Normally the ticket closes when its observation window comes out clean. **In pre-launch mode ([point 7](#7-pre-launch-mode-until-the-first-real-users)) a merge whose staging deploy and smoke end green has nothing to observe per ticket: the `stg` job closes the tickets of that merge's `Refs:` trailers as completed and moves their cards to Done, whether or not a Worker was affected** (ticket 46 started it for the no-Worker case); `deploy.mjs` marks a run that may close with the output `current=true`, printed whenever the staleness check passes (a stale run, or one with `--allow-stale`, does not print it: its commits travel with the later deploy); a failed check, comment or close leaves the ticket open and fails the run. Every commit references only its branch ticket, so a merge cannot close an unrelated one. Details: [deploy runbook](../runbooks/deploy.md#tickets-without-a-release).

### 6. CI/CD, environments and traceability

**CI/CD with GitHub Actions** (the Workers Builds native CI is ruled out: the PR checks, the migration of several databases and the production approval need Actions):

- It runs on every PR, and only on PRs (a branch pushed as a backup triggers nothing; CI starts with `pnpm work pr`). `concurrency` with `cancel-in-progress` per PR. Only what is affected: tests, typecheck and lint of the packages and apps that changed, with the Turborepo cache; no changes in apps, no E2E, otherwise only the E2E and acceptance scenarios of those apps. Parallel jobs: fast checks and E2E apart, E2E split across machines if they grow. Goal: CI response under about 10 minutes, measured in [ADR-0040](0040-process-metrics-and-monthly-review.md); if exceeded, measure which part takes the time before changing anything. Local first: the hook runs `pnpm check`; CI confirms, it does not discover.
- It migrates **all** the environment's D1 databases before deploying ([ADR-0033](0033-expand-contract-migrations.md)), covers all apps, and each deployment includes only the Workers affected ([ADR-0060](0060-deploy-affected-workers-only.md)); `concurrency` so that two deployments do not migrate at the same time.
- **Production is protected** with the GitHub Environment `prod` with a required reviewer (the person) and secrets per environment; Cloudflare tokens with minimum permissions, one per environment (available because the repo is public, [ADR-0043](archive/0043-public-repo.md)).
- **Safe deployment**: nothing is deployed or migrated without an explicit `--env`; the base `wrangler.jsonc` (no environment) does not point to production resources and the deployment scripts fail if the environment is missing (a `deploy` without an environment once overwrote a production Worker with another database).
- **Environment names**: in every technical identifier, `stg` and `prod`, always explicit (`wrangler.jsonc` environments and `--env`, GitHub Environments, `project.yaml` keys, workflow names). Cloudflare resources are named `<resource>-<environment>` (`global-stg`, `shard-1-prod`, `landings-stg`, `files-prod`); production Workers have no suffix (`app`, `bo`) because the name is their public URL, the staging ones are `app-stg` and `bo-stg`. In prose, "staging" and "production".
- Current Node LTS; pnpm pinned in `packageManager`. Rollback is `wrangler rollback` to any of the last 100 versions; it does not revert data or schema (hence expand/contract). Per-PR previews are deferred: they clash with a single set of staging D1 databases.

**Traceability** (formats: [traceability](../procedures/traceability.md)):

- **The universal identifier is the GitHub issue number**: PRD `#12`, ticket `#15`, task `#15/T3`. Text form `PRD #12` and `Ticket #15`, with a space; trailers `PRD: #12`, `Refs: #15`. PRD titles carry the prefix `[PRD]`; tickets do not.
- Ticket ↔ PRD is the native GitHub sub-issue. Branch `feature/15-invite-by-email`. Commit: conventional + trailers `Refs: #15`, `PRD: #12`, `Task: T3`. PR: conventional title, body with `PRD #12` and `Ticket #15` (filled by `pnpm work pr`), "Plan" and "Verification" comments, the same `type:` and `area:` labels as the ticket. Commit on `master`: PR title plus the PR number GitHub adds. Living spec: `@wip(#n)` on the branch, `@issue(#n)` on `master`. Example ↔ test: the stable `@id`. ADR: `related:`. Help and changelog: frontmatter `ticket: 15`. Migration: header `-- ticket: #15`. Feature flag: registry entry with its ticket. Deployment: Worker version message and Sentry release = commit SHA. Incident: `sev:*` issue linking the causing PR and the fix tickets.
- **Never `Closes #15`** in commits or PRs: it would close the ticket on merge. Use `Refs:`.
- **No ticket references in code comments** (`git blame` leads there); exceptions: `TODO` with its issue and `paid-plan(<decision>)`.
- **CI checks it** (`pnpm check:pr`): branch name `^(feature|bugfix|hotfix)/\d+-[a-z0-9-]+$` with the number of an open issue; commitlint with a `Refs: #<ticket of the branch>` trailer in every commit; PR body with `Ticket #N` (and `PRD #N` if the ticket has a parent) and the labels; no `@wip` and no `.work/` in what reaches `master`; a `size:` label, and `size:L` if the diff touches critical-zone paths; every commit authored with the project's noreply email; every example has a test by `@id` and no test cites a missing example, with which CI publishes the "Verification" comment.
- **No hand-written version constants**: the version of a deployment is the commit SHA (in `/health` and Sentry); the web client also compares the hash of its build ([ADR-0059](0059-web-client-version.md)). `package.json` `version` is not used.

### 7. Pre-launch mode until the first real users

worKampo has no real users until PRD #15 publishes the legal texts and asks to accept the terms (PRD #10, [vision](../product/vision.md#mvp)); the full cycle was designed for a product with users. Ticket 266 showed the cost: a trailer in the wrong paragraph forced a force push with the ruleset off, a `/reopen-acceptance`, a close without a merge and a wait for an observation window on a production nobody uses, while what found defects was automatic (CI, e2e, the CodeRabbit round). Not chosen: keeping the cycle (stops that protect users that do not exist), and everything local with one audit at the end (defects pile up, the Cloudflare deploy goes untested, agents lose their gates). So, until launch:

1. **Stays as it is** (automatic, catches defects): pre-commit (gitleaks and `pnpm check`), CI on every PR (check, e2e, CodeQL), protected `master` with the person's approval (moment 2), the CodeRabbit round, the automatic staging deploy with its smoke, the acceptance hook and the protected scenarios, and the critical-zone rules.
2. **Production by batches.** A merge deploys to staging only; the person launches the production job by hand, at least when each PRD closes and always before launch. No moment 3 per ticket.
3. **A ticket closes when its staging deploy and smoke are green**, Worker or not (the close of point 5 extended to every ticket). No observation window per ticket: it applies to each batch deploy to production, and a failure there is a new bug ticket.
4. **Two `check:pr` checks warn instead of failing**: the acceptance order (and its `Reopen:` trailer) and the `Ticket #N` and `PRD #N` lines of the PR body. commitlint, the `Refs:` trailer and the branch name stay blocking, because the close depends on them. The monthly review counts the warnings of the month.
5. **Lighter review in S**: in an S ticket outside the critical zones the reviewer subagent runs one round instead of up to three.
6. **Refinement without expiry**: `pnpm work start` no longer stops for a "Refinement" older than 14 days; it still stops when it is missing or followed by a `master` commit on a path the issue names.
7. **Exit**: when the person decides to launch, and at the latest before the first real user. Before that one L ticket audits the whole product (a `security` pass over all the code, the threat models of the critical zones checked again, dependency and secret scans, an accessibility pass over every screen and a restore test; PRD #17). Then every point above goes back to the cycle of this ADR, and this ADR gets an Update with the date.

Bad consequences accepted: production lags behind staging, and a batch deploy carries many changes, harder to bisect (staging's smoke and a production deploy at least per PRD keep it small); a warning can be ignored.

### 8. UI design needs the person's approval in every ticket

Every ticket that touches the interface (screens, components, visible texts, states), of any size and from level 1, goes through [design UI](../procedures/design-ui.md) in Specify with a mockup of the changed state, and stops until the person approves it; a change with no visible effect does not trigger it. Seen in ticket 266 (S): a line with the version in the user menu was implemented unseen and the person did not like it. The mockup is made in the coder session, not in the refinement, which only says whether the ticket touches the UI ("Toca la UI" line of the "Refinement" and of the Definition of Ready). Nothing is implemented without the approval, and a later change that contradicts the approved mockup is stop 1. The flow of S includes the step, and the `ui` pass of the reviewer follows whenever the ticket designed its interface. A mockup that the issue names as approved by the person, with its path in the `prototype`, meets the stop for the changes it covers: the session uses it, completes the missing states with the design-system patterns and asks only when it contradicts the change or what can be built; a change no approved mockup covers follows the whole stop. This costs S tickets one more turn of the person, which the person asked for.

### 9. Living specs only in `master`, and learnings

- **Permanent in `master`**: vision, living specs, ADRs, `docs/design/`, `docs/platform.md`, `AGENTS.md`, `docs/process/review.md`, the glossary, `docs/learnings.md` and the product content (help, legal, changelog). No frozen per-ticket folder (`intent`, `spec`, `plan`, `tasks`, `verification` went stale the next day and nobody reread them).
- **Temporary**: the PRD and the ticket's intent are the body of their issues; the change spec is the living-spec diff of the PR, edited on the branch and checked by the spec reviewer against what was approved; `plan.md`, `tasks.md` and `PROGRESS.md` live in `.work/` on the branch and `pnpm work pr` deletes them in the PR commit (the plan becomes a "Plan" comment, the tasks the issue checklist, the state the "Progress" comment; CI rejects a PR with any `.work/` file); the verification is the "Verification" comment generated by CI.
- **Tags in the living spec**: `@wip(#n)` on new or changed rules while on the branch, never in `master`; at the PR it becomes `@issue(#n)`, **one per rule** (`Rule:` block), the last issue that changed it. `pnpm specs:ids` gives each example its final `@id:<domain>-<issue>-<n>` (`@id:companies-15-1`), which never collides between parallel tickets; each test cites it. What is under construction across the product is seen on the board and in `pnpm work status`, not in `master`.
- **Living specs are grouped by domain** (a business context with its own rules and vocabulary), not by surface or mechanism: `backoffice` is not a domain, `flags` is technical, `platform` is operations. A rule lives in the domain that owns the data or the decision, even if the screen is elsewhere (test: "how does X work?" is answered with one file). A domain that passes about 300 lines becomes a folder when it hurts, not in advance. The `area:` labels of domains have a living spec the spec reviewer requires updating; the support labels (`area:platform`, `area:content`, `area:backoffice`) only filter the board. Where the specs live: [ADR-0079](archive/0079-modules.md). Template: Purpose · Rules (with Gherkin examples) · Terms · Out of scope; observable behaviour only, no tables, endpoints or libraries. They are shared with the GitHub link; a generated site with the status of each example (Astro + Starlight) is for when there are specs with real content and someone to show them to, separate from the customer help.
- **Learnings** in `docs/learnings.md` (in English): `AGENTS.md` requires reading the general section and those of the domains the ticket touches. A fixed format of 1 to 3 lines: when it applies · rule · why · link. They enter when closing a ticket (proposed in the closing comment, with `pnpm work close --learning`), when an error repeats or after a postmortem; they leave when they become an automatic check or a line of `AGENTS.md`. Limit about 100 lines: pruned or converted beyond it.
- **Ritual**: a 15-minute monthly review ([ADR-0040](0040-process-metrics-and-monthly-review.md)): automatic metrics, pruning of `learnings.md` and the roadmap. A PRD may carry a hypothesis; if it does, an "Outcome review" comment is added when it is closed.

### 10. The `pnpm work` commands

One script with subcommands in `scripts/work/`, used alike by the person and the agents: `status`, `inbox`, `resume`, `start`, `verify`, `run`, `pr`, `review`, `close`, `sync` and the GitHub writes; the list and what each does is [work](../procedures/work.md). The number is written `15` or `#15` (docs use the form without `#`). Common rules: repeatable without duplicating anything if cut halfway, `--dry-run`, clear failures, no credentials of their own. `status` creates no other source of truth: it only reads `PROGRESS.md`, the "Progress" comment, the issue checklist and the board. `pnpm work start` checks the refinement ([refinement](../procedures/refinement.md)): a firm ticket is born refined (with its "Refinement" comment and the person confirming the size), anything else is a note, and a requested change first joins an open ticket not yet started. `pnpm work verify` uses the `ticket` folder where the ticket is worked ([ADR-0081](archive/0081-coordinator-and-ticket-folder.md)), refuses uncommitted or unpushed code, requires choosing the database (`--fresh-data` or `--keep-data`) and adds `--live` and `--pull`.

## Consequences

- Nothing is fixed without a task; rounds opened by the person at moment 2 do not count toward the loop's 3.
- Good: fewer stops per ticket in pre-launch mode, no force pushes for a trailer, tickets close the day they merge, and a visible change is seen before it exists.
- Bad: one more turn of the person in S tickets that touch the UI; production lags behind staging until launch.
- The living-spec domain table, the `pnpm work` commands table and the CI details of the earlier ADRs are not repeated here: they live in the procedures and `project.yaml`. The history of each point is in the archived ADRs.

## Updates

- 2026-12-15 (the person, ticket 496): **[ADR-0102](0102-no-customers-mode-and-fewer-stops.md) replaces parts of this ADR** while `work.noCustomers` is on in `project.yaml` (until the pilot), and some for good. In the no-customers mode the App merges S and M PRs outside level-1 critical paths with `pnpm work merge`, and moment 2 no longer blocks. Stop 6 applies only to a new screen, pattern or component. Critical zones have two levels: only level 1 (session, isolation, migrations, billing, secrets) forces `size:L`; level 2 (harness and infrastructure) asks for the reviewer's security pass at any size; a diff that only changes comments or blank lines does not count. A ticket over 100 reviewable files is delivered in several PRs (`pnpm work pr --part`, label `pr:more`), not split into tickets; the living spec keeps `@wip(#n)` until the last PR, and the ticket closes with its last PR. A newer `master` commit on a path of the issue only warns in `pnpm work start`.
- 2026-12-16 (the person, ticket 502): **the agent sets the size in the no-customers mode**, while `work.noCustomers` is on in `project.yaml` (until the pilot; [ADR-0102](0102-no-customers-mode-and-fewer-stops.md)). In point 4, the size is no longer "confirmed by the person": when the agent creates or refines a ticket it classifies it, writes the size and its why in the "Refinement" comment, sets the `size:` label and moves the ticket to Ready without waiting for the person (the person, 2026-12-16: «lo que quiero es terminar lo mas parecido a una software factory y entrando yo solo cuando no quede mas remedio»). The person changes it only if they disagree; only the person lowers a size already set, and the agent may still raise it. The same holds for the sizes of a PRD's slicing in P2. How: [refinement](../procedures/refinement.md#the-size-in-the-no-customers-mode).
- 2026-12-16 (the person, ticket 501): **L only for what is really critical, in the no-customers mode** (until the pilot; [ADR-0102](0102-no-customers-mode-and-fewer-stops.md)). The person, 2026-12-15: «cuando se categorizan en L? L lo hace mas lento todo», and to the proposal: «si, amplíalo así». While `work.noCustomers` is on, the classification of point 4 is, the first that applies winning: **L** when the ticket changes a critical rule (how the session is validated, who sees which company, what each role allows, billing, secrets) or has a migration that deletes, renames or transforms data; **M** when it adds or changes business rules, the data model, an API contract, an additive-only migration, or a new interface pattern or component; **S** otherwise. A really large ticket does not go up to L for that: it is delivered in several PRs. Touching a level-1 critical path no longer forces `size:L` in the mode (the Size check warns instead: Update of the same date in ADR-0102). At the pilot today's classification comes back. How: [cycle](../process/cycle.md#flow-by-size), [refinement](../procedures/refinement.md#the-size-in-the-no-customers-mode).
- 2026-12-25 (the person, ticket 326; approved 2026-12-11, «Sí, los dos»): the exit list of [point 7](#7-pre-launch-mode-until-the-first-real-users) adds the launch changelog entry, written by the exit ticket ([ADR-0086](0086-user-changelog.md)). Until launch, the Document step of point 2 writes no changelog entry, whether or not the change is visible.
- 2026-12-26: replaced in part by [ADR-0108](0108-tickets-from-the-console.md): the cycle by moments, the sizes that change steps, the stops, the work log and the verification package are gone; the branch from `master`, the squash, staging and production stay.
- 2026-12-28 (the person, ticket 734): **the rules of a living spec are normal text**, and only their examples stay in the `gherkin` block. The person: «en specs cual es la utilidad de tener las reglas dentro de ```` ```gherkin ```` ?», and to the proposal: «si a todo, incluye lo de la regla como texto normal». No program runs that block, and inside it there are no links, bold or lists. In point 9, the `Rule:` block becomes a heading with its details, and `@issue(#n)` becomes the line `Último ticket: #n`, still optional and one per rule; `@id` stays on each example. Format: [living specs](../../modules/_core/docs/README.md#mold).
- 2026-12-31 (the person, ticket 804: «Sí, apruébalo»): the exit list of [point 7](#7-pre-launch-mode-until-the-first-real-users) adds removing the permission to start the migration history again ([ADR-0033](0033-expand-contract-migrations.md), Update of the same date): `customers: true` in `project.yaml`, before the first customer. From then on no deploy deletes a database.
