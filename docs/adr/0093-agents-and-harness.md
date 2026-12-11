---
status: accepted
date: 2026-12-11
related: [15, 16, 21, 22, 29, 30, 31, 32, 41, 43, 45, 58, 64, 66, 76, 80, 81, 82, 92]
---

# ADR-0093: Agents, sessions and the harness

## Context

Consolidation of the second topic of the batch in [ticket 400](https://github.com/worKampo/workampo/issues/400), done in [ticket 422](https://github.com/worKampo/workampo/issues/422), by the rule of [ADR index](README.md) ("Consolidating", ticket 399). It holds everything still in force of [ADR-0021](archive/0021-orchestrator-and-subagents.md), [ADR-0022](archive/0022-model-and-effort-by-complexity.md), [ADR-0030](archive/0030-test-designer.md), [ADR-0031](archive/0031-ui-ux-designer.md), [ADR-0032](archive/0032-security-reviewer.md), [ADR-0041](archive/0041-agent-boundaries.md), [ADR-0080](archive/0080-agent-harness.md), [ADR-0081](archive/0081-coordinator-and-ticket-folder.md) and [ADR-0082](archive/0082-less-context-per-ticket.md), with their Updates applied. They are in the [archive](archive/README.md): read this one, not them. The cycle they work inside is [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md).

Three of them were only partly of this topic and carry a remainder that belongs to a topic of the second batch of consolidations (a ticket that touches it consolidates it with its own topic): the **placement of tests** and the testing strategy ([ADR-0029](0029-testing-strategy.md), [ADR-0076](0076-test-placement-after-the-reorganisation.md)) stay there, and the **design system** and its rules stay with [ADR-0066](0066-design-system.md); this ADR keeps what concerns the roles of the test designer and the UI/UX designer.

Why the harness looks like this (measured in ticket 260 and 268): 271 subagent launches in a month, none using the adapters of `.claude/agents/` (roles ran as `general-purpose` with a role brief, so the hook that protects the acceptance scenarios and every adapter's `model:` never applied); the full cast of roles was used only for four days; a subagent starts with no context and rereads what the orchestrator has; and a ticket of size L reread 55 M tokens of context in the main session against 7.9 M for its four subagents, because each token that enters early is paid once per remaining turn.

## Decision

### 1. Who talks to whom

- **Three named sessions work, and the person talks with two** (the person, 2026-12-10, ticket 402). The names are written the same in Spanish and in English, untranslated: «product y delivery», the roles Product manager and Delivery coordinator, and Ticket orchestrator for the ticket's session (which the person sees more as "coder"); «designer» was rejected (it clashes with the UI/UX designer and the `test-designer`), and so was «coder» for the delivery session, which never writes code. Before, the repo knew one coordinator that did everything, so a new session reading the process acted as the whole coordinator and offered «comienza N» even when it was the strategy one.
  - **Product session** (Product manager): UI design in the `prototype`, refinement, the order of PRDs and tickets, research and debates; it creates and edits issues with `pnpm work`. It does not open ticket sessions nor say «comienza N». Main folder, always on `master`, reading only; it never implements.
  - **Delivery session** (Delivery coordinator): opens and follows the coder sessions, carries the stops and the person's moments, and names the next ticket after a merge. It does not refine nor reorder: what an issue lacks it asks the product session for, through the person. Same folder and limits.
  - **Coder session** (Ticket orchestrator): the cycle of one ticket ([ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md)), one clean context per ticket in the `ticket` folder. The documents that explain how it works inside (the steps, the subagents) keep saying "orchestrator".
- **Channel between the two that talk with the person**: no messages are copied between sessions. Every agreement of the product session with the person is written first in the issue (body or comment, quoting the person), and the person only tells the delivery session «lee el comentario de #N»; the issue is the source of truth.
- **The coder session works as a subagent of the delivery session**: its end-of-turn notice reaches the delivery session, and what it needs from the person (a stop, opening the PR, `/reopen-acceptance`, `verify`) it says and stops; the delivery session asks the person in one line (what and where) and takes the answer back, quoting the person. The person may enter any coder session to see what happens and intervene: the session follows the instruction and tells the delivery session what changed and the SHA, and the delivery session reviews only that delta. When a stop needs a real conversation (three failed rounds, a long design doubt), the delivery session tells the person to talk in that session and the person goes back to it afterwards. It does not repeat progress notices: it talks when a phase ends, when the person must do or decide something, and when the ticket ends. Why one interlocutor per ticket in progress: in ticket 279 the person got lost between sessions, with changes split between two and messages that crossed.
- **«comienza N» orders every phase** (the person, 2026-12-10): the person never opens a ticket's session nor runs `pnpm work start`. «comienza N» orders the whole ticket, all its phases and its review session: the delivery session opens the coder session with only `/ticket N` as the brief (what the issue lacks is written first in the issue) and every later phase at the cut where the previous one stops, without asking, and only if the app refuses the start does it offer it to the person with a button. In M and L, after the person opens the PR and says so, the review is a new session that begins with `pnpm work pr`. (T#392 once stopped at a cut because the delivery session asked «¿Abro la fase Build?»: its notice arrives as an event, not as a message of the person.)
- **Review before the PR**: a ticket that touches process, ADRs, `AGENTS.md` or `docs/` stops with the PR prepared and is reviewed on `git diff master...<branch>`: by the product session if it comes out of its debate, by the delivery session otherwise. Findings are treated as those of Verify, and each gap of context is written in the repo for the next session to read alone. It is a fixed step, not a mandatory stop. How: [sessions and folders](../process/cycle.md#sessions-and-folders).
- **Subagents** never talk to the person or to each other and never launch other subagents. Each receives a self-contained assignment (goal, files and ADRs, definition of done, what not to touch) and returns a status (`done`, `blocked` or `failed`), summary, evidence, files touched and open questions. Parallel reading is free; parallel writing only according to the waves of `tasks.md`. Reviewers receive spec and diff, not the implementer's reasoning. The orchestrator's own rules (moments, stops, loops, `PROGRESS.md`, assignments) live in `docs/agents/orchestrator.md`.

### 2. When to launch a subagent, and which

The orchestrator does the work of each step itself, with a skill. It launches a subagent only for (a) an information barrier, (b) work that would load its context heavily (broad searches, walking the app in a browser, large logs), (c) `[P]` tasks in parallel, or (d) mechanical work for a cheaper model. There are **three subagents**, always launched with their type (`subagent_type`), **never as `general-purpose` with a role brief**, which is a process error:

- `test-designer`: tests before code, without seeing the implementation ([point 6](#6-the-test-designer-and-the-protected-acceptance-scenarios)).
- `reviewer`: the spec review, the security review ([point 8](#8-security-review)) and the interface review ([point 7](#7-the-uiux-designer)), one launch per pass (`spec`, `security`, `ui`), in parallel, getting spec and diff and never the reasoning.
- `implementer`: the `[P]` tasks of a wave, and in M and L every task of `.work/tasks.md`, one subagent per task; the orchestrator launches, checks and commits but does not edit code (in S it may implement itself).

Searches use the tool's own agents (`Explore`) at `fast`; there is no researcher, planner, writer, verifier or slicer role: that work is the orchestrator's, with the skills of `.claude/skills/` (thin adapters of the neutral documents in `docs/procedures/`: `slice-prd`, `plan-tasks`, `design-ui`, `threat-model`, `verify-package`, `document`, `refine-ticket`, `pr-review-loop`, and `ticket`). `docs/agents/` keeps the orchestrator, routing and the three subagents. Without subagent support, the orchestrator runs the roles in sequence.

### 3. Model and effort by complexity

| Level | Model today | Effort | Use |
|---|---|---|---|
| fast | Haiku 5.5 | low | read-only searches, run `check` and summarize |
| standard | Sonnet 5.5 | medium | well-specified task, small plans, normal review |
| max | Opus 5.5 | high | design decisions, cross-cutting plans, debugging after the 2nd failure |

- The level is only for routing; it is not recorded or measured. The table of roles and rules lives in `docs/agents/routing.md`, a single place to change models.
- **The orchestrator's level follows the ticket's size**: `standard` for an S ticket that touches no critical path, `max` for M, L and critical paths; the product and delivery sessions work at `max`. A `standard` session that raises the ticket to M or L, or finds a critical path, updates its progress and stops, and the work resumes in a new session at `max`. The security reviewer always works at `max`.
- **Always `max`**: auth and session, isolation between companies, migrations, billing, secrets. A `failed` or `blocked` result retries one level up; after `max` it escalates to the person.

### 4. Less context per ticket

- **One clean context per ticket**: the orchestrator starts with `pnpm work start <n>` and resumes from `.work/PROGRESS.md` or the "Progress" comment and the issue. One ticket at a time per folder.
- **A session per phase in M and L**, two fixed cuts and not an automatic compaction: with the tasks approved (end of Tasks) and with the PR prepared. Each phase resumes in a new session with `pnpm work resume`.
- **Short reading and outputs**: `pnpm work start` and `resume` print the line ranges to read by size and domains; `pnpm check` prints one line per green step and the whole output only of a failing one.

### 5. Folders, harness and boundaries

**Folders.** The product and delivery sessions in the main folder, always on `master` and reading only; one fixed **ticket folder** (logical name `ticket`), a linked worktree reused by every ticket: `pnpm work start` puts it on the ticket's branch (creating it if missing), the orchestrator works there and `pnpm work verify` runs there without changing its branch, refusing uncommitted or unpushed code (the database there survives between tickets, so `--keep-data` works across them). `pnpm work close` (after the merge) and `pnpm work sync` fast-forward the main folder's `master` to `origin/master`, only when it is clean and on `master`; they never merge, reset or discard. One folder per ticket, to work in parallel, comes later when there is disk for it. The ticket folder is a worktree of the same repository, so the per-folder git identity of its parent must cover it ([bootstrap](../process/bootstrap.md)).

**Logical names.** `project.yaml` has a `workspace` section with the logical names (`ticket`, `prototype`, `reference`) and their default path ([ADR-0045](0045-project-profile.md)); a git-ignored `workspace.local.yaml` overrides them on one machine. Scripts and documents use the logical name, never a path or a local folder name; `pnpm check` fails on absolute machine paths and local folder names in any tracked file (the repo is public, [ADR-0043](0043-public-repo.md)).

**Everything inside the repo.** Every session starts inside the repo (the main folder or the `ticket` folder): outside it none of its agents, skills, hooks or settings load. Subagents, skills, hooks and settings live in `.claude/`, their documents in `docs/`; nothing in `~/.claude/` or any folder outside the repo. The versioned `.claude/settings.json` holds only what is the same for anyone: the hooks and `claudeMdExcludes`, which turns off the user's global `CLAUDE.md` and rules by glob. What each machine has (the user's plugins in `enabledPlugins`, the user's skills in `skillOverrides`, personal absolute paths) goes in the git-ignored `.claude/settings.local.json`: a machine's inventory does not belong in a public repo and would go stale with every new plugin or skill. Plugins synced from the person's Claude account cannot be turned off from the settings. The `**/.claude/rules/**` exclusion would also hide a future `.claude/rules/` of the repo: change the glob before adding one.

**What goes where.** What exists only in one tool (in Claude Code, opening the ticket as a child session of the delivery session; the desktop app's PR watching) goes in its adapter (`CLAUDE.md` or a skill), never in `docs/process/`. A rule of how work is done goes into `docs/` or `AGENTS.md`: a session's memory keeps only conversation preferences. CI requires every adapter of `.claude/agents/` and `.claude/skills/` to name a document in `docs/` that exists (`scripts/agents/check-paths.mjs`).

**The acceptance hook.** A project hook in `.claude/settings.json` blocks writing to `e2e/acceptance/` unless the hook's `agent_type` is `test-designer`, the orchestrator included. It covers the file tools, not a shell command that writes a file: the hard barrier is the CI order check and `/reopen-acceptance` ([point 6](#6-the-test-designer-and-the-protected-acceptance-scenarios)).

**Agent boundaries.**
- **Own identity**: agents work on GitHub as their own GitHub App (`workampo-agents`), never with the person's account (GitHub does not allow approving one's own PR, so the approval would be worth nothing). The App has minimal permissions (contents, pull requests, issues; no administration) and is on no bypass list. **`pnpm work` always acts as the App**, also when the person launches it: without `GH_TOKEN` it gets the token from `scripts/github/app-token.mjs` and stops if it cannot, never falling back to `origin` nor the person's `gh`. The person runs no `pnpm work` command: the session runs them all and copies each command the person must run into its final message.
- **Least privilege**: agents cannot merge to `master`, approve Environments or deploy to production. A ruleset on all branches blocks force push, so the history of a PR cannot be rewritten. The person cannot approve the PRs they open, so `.github/rulesets/master.json` keeps the approval with a pull-request-only bypass for the repository and organization admin, and `.github/rulesets/master-checks.json` holds the required checks (`check`, `check-pr`), linear history, no deletion and no force push, with no bypass for anyone; `.github/CODEOWNERS` gives every file to the project account, which no App can be; `scripts/github/rulesets.test.mjs` checks that agents cannot merge.
- **No credentials**: agents never create, read or rotate secrets and have no production tokens; steps with credentials are manual steps for the person. They only use 1-hour installation tokens of the App; its key is out of their reach ([ADR-0064](0064-local-secrets.md)).
- **AI review in CI**: every PR gets an automatic review applying `docs/process/review.md` ([ADR-0015](0015-agent-context-multi-tool.md)) in addition to the human one and the reviewer subagent: **CodeRabbit on its free plan** (it covers public repos). It comments and proposes; it does not approve or block, except for a finding from the "No entra" list. Its free plan does not review PRs opened by a bot, so the person opens each PR with the `gh pr create` command `pnpm work pr` prints. Copilot review is ruled out (not in the free plan).
- **Irreversible actions** (deleting data, purges, production configuration changes) always need the person's explicit confirmation.

### 6. The test designer and the protected acceptance scenarios

Whoever designs the tests is not whoever implements: if the same agent writes tests and code, a shared misunderstanding comes out green. The `test-designer` (`docs/agents/test-designer.md`) receives the change spec and the plan, **not** the implementation; delivers the cases per layer tied to the spec's examples plus the edge cases of [ADR-0029](0029-testing-strategy.md), written as failing tests (`it.fails`, [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md)) that are the first wave of `tasks.md`. Level `standard`, `max` in critical zones; mandatory by size.

**Protected acceptance scenarios**: one Playwright E2E per example approved at moment 1, citing its `@id` and walking the app as a user would (interface or public API), in the module they cover (`modules/<id>/e2e/acceptance/<app>/`; the isolation suite stays in `apps/api/e2e/acceptance/`, [ADR-0076](0076-test-placement-after-the-reorganisation.md)). They do not run in pre-commit nor count for the per-wave green; they must be green in `pnpm work pr` and in CI.
- **First, and untouchable afterwards**: in the PR, the commits that touch `e2e/acceptance/` come before any commit that touches another path; before them only commits that touch `docs/` and `.work/` are allowed (ADR-0076). CI fails otherwise, and since force push is blocked the order cannot be rewritten.
- **Reopening them** (a badly written scenario, or an example approved again at stop 1) needs a `/reopen-acceptance` comment from the person's account on the issue; CI checks the author, so the App cannot issue it. The comment opens a new segment of the order check, marked by the trailer `Reopen: <comment-id>` on the commit, one commit per comment, not by time (commit dates are set by whoever commits).
- **The implementer does not edit them** and adapts the code to the spec, not to the test; it can run them and see which example fails and at which step. The spec reviewer checks that there is exactly one scenario per approved example and that each says the same as its example; an example without a scenario is a Verify failure.
- **After the merge** they stay in the E2E suite of every PR and are the basis of the staging smoke; changing the scenario of an existing rule is only possible in a ticket whose moment 1 approved the change, with the same ordering rule.
- In other steps the test designer's suggestions are: propose E2E when touching a screen or critical journey in Implement, and propose regenerating screenshots in Document if the interface changed.

### 7. The UI/UX designer

How a screen looks is part of what is asked for, so what is visible is approved before implementing (stop 6 of [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md)). The design is the orchestrator's procedure [design-ui](../procedures/design-ui.md) and the review is the `ui` pass of the reviewer; neither implements. The design step is never skipped, whatever the size or the level: at level 0 it only records that nothing is visible. Prerequisite: `docs/design/` (tokens, components, patterns, tone of the texts; [ADR-0066](0066-design-system.md)).

| Moment | What it does | Deliverable |
|---|---|---|
| PRD (P1) | Navigable prototype (HTML or artifact) to validate with the person before slicing; recommended in PRDs with a new interface | Prototype linked in the PRD's issue |
| Specify | Flow and **all states** of each screen: empty, loading, error, no permissions, long data and unicode, mobile | UI section in the issue, next to the intent, in every size that touches the UI |
| Verify | Review against the spec and `docs/design/` on light and dark, mobile and desktop screenshots | Matrix in the "Work log" comment |

The designer proposes the **level of the change** and the person confirms it together with the size:

| Level | Change | What is approved |
|---|---|---|
| **0** | Nothing visible | Nothing |
| **1** | Inside an existing pattern: a field, a column, a text, a state | Description naming the pattern, and a mockup of the changed state |
| **2** | New screen or a major change, with existing patterns | Mockup with all states (empty, loading, error, no access, mobile, dark); in a change, before and after side by side |
| **3** | A pattern or component that does not exist in `docs/design/` | Level 2 plus the proposal of the pattern or component with the why; the change to `patterns.md` or `components.md` goes in the same PR; the ticket is at least M |

- With no prior design, the designer first searches `docs/design/` for the pattern that fits (level 2); if nothing fits, level 3. For a change to an existing design, start from a screenshot of the current app and show before and after. During implementation, an adjustment inside the pattern that changes nothing of what the screen does is the agent's, with a before and after screenshot in "Decisions made"; one that contradicts the approved mockup or visibly changes what the user sees is stop 1; at moment 2, whatever is not liked is an "adjustment within scope" finding.
- **Where it lives**: the mockup in HTML in the `prototype` (outside the repo); the approved screenshots (light and dark, desktop and mobile) in the issue's UI section, as a temporary record. After the merge, **the truth is the implemented app** plus the rules of `docs/design/`: the prototype is not kept as a mirror and serves to propose changes. The canvas still rules for tokens and for screens not yet built.
- **Accessibility** (WCAG 2.2 AA): keyboard, focus, contrast, labels and associated errors, `alt`, `prefers-reduced-motion`, touch targets, screen readers in drawers and modals. Automatic: `@axe-core/playwright` in every E2E; serious violations break CI.
- **SEO** (public pages only: marketing, help, changelog, landings): unique title and description, Open Graph, canonical, `hreflang` between languages ([ADR-0047](0047-i18n-from-the-start.md)), `sitemap.xml`, `robots.txt`, structured data where useful, correct headings, optimized images; landings with SEO fields per company, a sitemap entry and a 301 from the old URLs when going from `path` to `subdomain`; app and backoffice with `noindex`. Automatic: Lighthouse in CI with thresholds that break it.
- Level `standard`; `max` in new complete flows. Visual regression is deferred.

### 8. Security review

- **Threat model** (the procedure [threat-model](../procedures/threat-model.md); L and critical zones, and rendered company-written content): what can go wrong, who exploits it, what prevents it, written in the issue next to the intent as threat → control → verifiable example. **Verify**: the `security` pass of the reviewer (always `max`) reviews the diff against that section and the fixed checklist and writes a matrix in the "Work log" comment. It cannot be skipped in critical zones and rendered company content; elsewhere it is suggested.
- **Fixed checklist** (the security pass of `docs/process/review.md`): authorization and isolation (IDOR, the isolation suite green); XSS in landings (JSX escapes by default, rich text sanitized, `dangerouslySetInnerHTML` forbidden without a sanitizer, strict CSP); CSRF (`SameSite=Lax` plus `Origin`); open redirect (`return_to`); injection (only parameterized Drizzle queries); session (expiry, revocation, rotation on sign-in); webhook signature; secrets out of code, logs and errors; headers (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`); no personal data in logs, Sentry, telemetry or analytics.
- **Automatic in CI** (critical findings break it): CodeQL, gitleaks (pre-commit and CI), `pnpm audit`, Renovate and Dependabot security alerts ([ADR-0058](0058-agent-and-repo-tooling.md)), and a headers integration test.
- **Deferred before opening to real customers**: an external pentest, `security.txt` and a periodic audit.

## Consequences

- The adapters' tools, model, effort and the project hook apply; the main session stays small, holding the plan, the briefs and the returns, not the code. An S ticket costs less; one raised to M or L, or that reaches a critical path, moves to a `max` session. The first M or L ticket after the merge of ticket 268 measures the effect.
- On a new machine nothing of the user's is turned off until its `.claude/settings.local.json` lists it; a plugin or skill added later loads until it is listed. Without subagent support, nobody but the person can write `e2e/acceptance/` through the file tools.
- Moving or renaming a folder is one line in the local file, not a change to scripts or documents. Working two tickets at once needs the per-ticket folders; until then, one ticket at a time.
- The roles of the former cast that became procedures (slicer, researcher, planner, writer, verifier) are no longer subagents; their documents moved from `docs/agents/` to `docs/procedures/`.
