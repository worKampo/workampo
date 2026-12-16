---
status: accepted
date: 2026-12-15
related: [92, 93, 94, 101]
---

# ADR-0102: No-customers mode, several PRs per ticket and fewer stops

## Context

Debate of the person with the product session, 2026-12-15, done in [ticket 496](https://github.com/worKampo/workampo/issues/496) of PRD 380. The person: «necesito suavizar un poco las restricciones, veo que el flujo actual tiene demasiada burocracia y nos frena», and then «sobre todo en esta etapa que no hay ni 1 cliente, solo el agente y yo».

The real external limits, checked in the debate:

- Free GitHub needs a public repo for rulesets, secrets per environment and deployment approval ([ADR-0101](0101-public-repo.md)). GitHub Team gives the agents no more power, and would only help with a private repo.
- CodeRabbit does not review PRs opened by a bot («Bot user detected»), has a limit per hour and skips PRs of more than 100 files.
- Everything else was our own choice.

The rule "a repo with fewer than 10 stars gets no automatic CodeRabbit review" ([ADR-0093](0093-agents-and-harness.md), point 5) is not in CodeRabbit's documentation and is not confirmed. The review is still asked by hand, because an automatic review would review every push and spend the limit (the person: «entonces sigamos igual»). Copilot stays ruled out: a separate product, paid by use (the person: «seguimos igual»).

The person decided each point one by one: «1 si, 2 si, 3 si, 4 si, 5 si, 6 si, modo sin clientes OK, varias prs OK».

## Decision

### 1. No-customers mode, until the pilot

(The person: «modo sin clientes OK».) It is a switch: `work.noCustomers: true` in [`project.yaml`](../../project.yaml).

- **The App opens the PR and asks for the review (replaced: see the result of the experiment below, the person opens PRs again).** `pnpm work pr` opens the PR as the agents' App and comments `@coderabbitai review` (when some file is reviewable), instead of printing the command for the person. CodeRabbit's documentation says that comment forces the review of an author it skips.
  - **It is an experiment first** (the person: «perfecto hagamos esa prueba agente hace pr y pide review a coderabbit»), on the PR of ticket 496 itself. If CodeRabbit reviews it, the new flow stays. If not, the person's flow comes back (the person opens the PR and comments), and an Update here says why.
  - **Result of the experiment (2026-12-15, PR #498)**: CodeRabbit skipped the PR: a bot author needs a paid seat, and the project spends nothing. The person opens PRs again and comments `@coderabbitai review`. `pnpm work pr` prints the person's `gh pr create` by default, also with `work.noCustomers` on. The key `work.appOpensPrs: true` (with `work.noCustomers` on) turns the App's opening back on if that changes.
  - **The fallback for one PR**: `pnpm work pr --by-person` prints the person's `gh pr create`, as before. On a bot skip, `pnpm work review` says so and proposes it: close the PR, then `pnpm work pr --by-person`.
- **The App merges S and M tickets outside level 1 and merge's own gates**, with `pnpm work merge <pr>`: a squash merge pinned to the head it checked. Only when every gate passes:
  - the switch is on;
  - the PR's base is `master` and the ticket has exactly one `size:` label, `S` or `M`;
  - CI is green at the head: every check run and status passed, every check suite at the head completed, the `CodeQL` check present, and, by name, the checks `master-checks.json` requires;
  - the head is not behind `master`;
  - CodeRabbit reviewed the PR and no reviewer's latest review requests changes;
  - no reviewer thread is unanswered;
  - no CodeQL alert is open;
  - the reviewer subagent's pass is clean at the head: `pnpm work review <pr> --reviewer-clean <sha>`, with the SHA of the head the reviewer saw, records it as the App's comment `Reviewer pass: clean at <sha>`; it refuses and posts nothing if the head moved, and a new push needs a new one; when the diff touches a level-2 path outside the own gates, also the security pass, `--reviewer-clean security <sha>` (`Reviewer pass (security): clean at <sha>`);
  - the diff touches no level-1 critical path (point 3) and none of merge's own gates.

  If something is missing, it lists it and merges nothing. L, level 1 and the own gates: the person merges, as before.
- **Where it runs**: only from a clean checkout at `origin/master`, the main folder after `pnpm work sync`, so that master's code and data judge the PR, never the PR's own. It fetches the PR's head and reads the diff with git, pinned to the head SHA GitHub gave, the same SHA the merge is then asked for. A ticket folder is on its branch, so the coder session cannot run it: the delivery session does, from the main folder.
- **Merge does not merge its own gates** (the person, 2026-12-15: «Sí, que se niegue»). The list is `OWN_GATES` in `scripts/work/merge/diff-gates.mjs`: what CI and merge run, so a PR cannot change its own judge (`scripts/**`, `.github/**`, `.claude/**`, every `package.json`, the lockfile and workspace, the whole of `project.yaml`, `.coderabbit.yaml`, the tool configs, the critical paths list, the reviewer's brief, `AGENTS.md` and `CLAUDE.md`, the wrangler and vite configs). Matching ignores case and reaches dot folders, and a diff path that differs only by case from another path is refused. Every level-2 path is today also an own gate, so the App merges no level-2 diff; the security-pass gate stays for a future level-2 path outside the own gates. A comment-only change to a critical file does not count, but the printed code is compared too (a line break that changes the code counts) and directive comments (`@__`, `#__`, `@ts-`, `@jsx`, `biome-ignore`, `eslint-`, `vite-ignore`, `webpackIgnore`, `@vite`) count when added, removed or moved. It was four items when the person said «Sí, que se niegue»; Verify widened it, as the reading of «los checks que merge exige», and the person accepted the wider list (2026-12-15: «Sí, acéptalo»). A diff that touches one: it refuses and says «lo fusiona la persona», as with a level-1 path.
- **A process rule, not a server one** (the person, 2026-12-15, option 1 «Regla de proceso»): while the mode lasts, L, level 1 and merge's own gates are merged by the person because the process says so; the server does not prevent the App from merging them (its token could merge any PR through the API). `master-checks.json` still enforces CI green and an up-to-date branch. `.claude/settings.json` denies `gh pr merge` to the agents, so `pnpm work merge` is the App's only merge path.
- **Production stays the person's**, by batches, with the approval of the `prod` environment. The "No entra" checks in CI, CodeQL and gitleaks do not change.
- **Moment 2 no longer blocks**: the person checks in staging what they want, when they want. An error is fixed with another merge (there are no customers).
- **The App's bypass**: the App (actor `Integration`, the `appId` of `github.agentsApp`) is in the bypass list of `.github/rulesets/master.json`, with `bypass_mode: pull_request`, and only there: it skips the whole `pull_request` rule of `master` (approval, code-owner review, approval of the last push, squash-only method). `.github/rulesets/master-checks.json` (required checks, linear history, no deletion, no force push) keeps no bypass for anyone, so CI green, an up-to-date branch and linear history still hold. `scripts/github/rulesets.test.mjs` allows the App only in `master`, with its id, on a PR, and only while `work.noCustomers` is on. The agents cannot change rulesets: the person applies them with `scripts/github/setup-repo.sh`, a manual step.
- **At the pilot** (the issue: it is a switch): the person turns `work.noCustomers` off, removes the App's entry from `master.json` and applies the rulesets again. With the switch off, `pnpm work pr` prints the person's command and `merge` refuses. `rulesets.test.mjs` fails while the bypass outlives the switch.

### 2. A large ticket, several PRs

(The person: «si prefiero tickets grandes pero varias prs», «varias prs OK».)

- A ticket is no longer split because its PR would pass 100 reviewable files: it is delivered in **several PRs in a row to `master`**. Each one is a part that works on its own, with CI green, at most 100 reviewable files and its own CodeRabbit round. The parts follow the cuts M and L already have (end of Tasks, waves).
- **The mark**: `pnpm work pr --part` puts the issue label `pr:more` on the ticket (and creates the label if missing); the last PR, opened without `--part`, removes it. A label, because the staging job reads the issue and never sees a PR body.
- **PR k of the ticket**: k counts the merged PRs of the ticket's branches, plus one. From the second, the title ends in `(PR k)` and the body has the line `PR k of the ticket`.
- **The ticket stays open until the last PR.** While it carries `pr:more`, the staging job, the observation window and `pnpm work close` do not close it, move its card or close its PRD; `close` still brings `master` up to date. The living spec keeps `@wip(#n)` until the end: the Temporaries check of `check:pr` lets the ticket's own `@wip(#n)` through while it carries the label; `.work/` never. The verification package and the close are the whole ticket's.
- **What must not show yet is merged turned off** (no route or no menu entry) until the last PR.
- **The next PR keeps the branch name**: the repo deletes the head branch at the merge. `pnpm work resume <n>`, with the last PR merged and `pr:more`, puts the branch back on `origin/master`, with `.work/` restored from the commit before its removal. It refuses, changing nothing, while the branch is still on `origin`, when the local branch holds commits that were not merged, or with uncommitted changes; it never forces.
- `.coderabbit.yaml` filters out what is not worth a review (the ADR archive, generated files), and `pnpm work pr` counts with the same filters.

### 3. Critical paths in two levels

(Point 1.)

- **Level 1, `size:L` required**, only for the critical product: session, isolation, migrations, billing and secrets.
- **Level 2, any size, with the reviewer's `security` pass**: the harness and the infrastructure (`scripts/deploy/**`, `.github/workflows/**`, `.claude/hooks/**`, `apps/api/wrangler.jsonc`, `scripts/cloudflare/**`, `scripts/github/app-token.mjs`).
- **A diff that only changes comments or blank lines** in those paths does not count as critical. The check compares the base and head files without comments: with the TypeScript parser for JS, TS and JSON, quote-aware for SQL. YAML, shell and other extensions always count.
- [critical-paths](../procedures/critical-paths.md) gives each path its level; the Size check of `check:pr` fails a level-1 path without `size:L` and warns on a level-2 one; `merge` refuses a level-1 path.

### 4. Fewer stops

(Points 2 to 6.)

- **The refinement brake of `pnpm work start` becomes a warning**: it names the `master` commit that touched a path of the issue and starts anyway. `--refined-ok` is gone. A missing "Refinement" comment still stops it.
- **The review before the PR** by the product or the delivery session is only for tickets that create a new ADR or change a decision of an ADR. Other docs and process changes, no.
- **Consolidating an ADR** is no longer forced by counting 3 Updates: it is consolidated when its topic becomes confusing, in a ticket of its own, and the next ticket that touches it is not forced to do it ([ADR index](README.md), "Consolidating").
- **Stop 6 (approved mockup)** is only for new screens, patterns or components. A text or a small visual adjustment does not stop: it is shown in the verification package.
- **In an S ticket without UI**, moment 2 is review and merge, which in the no-customers mode the App does.

## Consequences

- Good: an S or M ticket goes from its PR to staging without waiting for the person; a large ticket stays one issue with one verification; the person's time goes to what only the person can decide.
- Bad: a defect can reach staging unseen by the person, fixed with another merge; the App can merge to `master`, so the barrier is the gates in `pnpm work merge`, which master's code judges, a bypass that skips the `pull_request` rule while `master-checks.json` holds, and a process rule: the person merges L, level 1 and any change to those gates. The server does not prevent the App from merging those, and `gh pr merge` is denied to the agents.
- This partly replaces [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md) (points 1 and 5, moment 2 and the merge; point 3 and point 8, stop 6; point 4, critical zones and the 100-file split; point 7, protected `master` with the person's approval and the refinement stop; point 9, `@wip(#n)` until the last PR) and [ADR-0093](0093-agents-and-harness.md) (point 1, the review before the PR; point 5, agents that cannot merge, an App on no bypass list, the person opening every PR, and the 10-star claim). Both stay `accepted`, with an Update that names the points.
- How it works day to day: [cycle](../process/cycle.md), [work](../procedures/work.md), [branching](../process/branching.md).

## Updates

- 2026-12-16 (the person, ticket 502): **the mode also brings one session per ticket, the size set by the agent and «comienza» for a queue.** While the switch is on, one coder session does the whole ticket with no cuts and «comienza» takes a queue or a PRD (Update of the same date in [ADR-0093](0093-agents-and-harness.md)), and the agent sets the size of a new ticket without waiting for the person (Update of the same date in [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md)). At the pilot they end with the rest of the mode; the cuts of M and L come back if decided then.
- 2026-12-16 (the person, ticket 501): **in the mode, level 1 no longer sets the size, and level 1 stops catching the plumbing** (the person, 2026-12-15: «debemos revisar la limitacion que pasa muchos tickets a L y despues me toca intervenir», «la mayoria se convierten en L aunque sea algo minusculo»). Point 3 changes while `work.noCustomers` is on:
  - The Size check of `check:pr` passes a level-1 diff under any `size:` and warns that the reviewer's `security` pass and the person's merge are needed. It applies the mode only when `work.noCustomers` is `true` in `project.yaml` at both the merge base and the head, so a PR cannot turn it on for itself. `pnpm work merge` still refuses a level-1 diff («lo fusiona la persona»), and the reviewer's `security` pass is mandatory for every level-1 diff.
  - Every migration stays level 1. Reading the SQL of an additive-only migration to count it at level 2 was tried and dropped at stop 5 of ticket 501: three security passes of the reviewer each found a new way past a hand-written SQL reading (the person: «Recortar»). In the mode a level-1 migration no longer forces `size:L`; it only costs the person's merge. Drizzle-kit's `meta/*.json` stay level 1 with them, so the decision to count them at level 2 is moot. The reading is deferred to ticket 505 (Post-MVP).
  - `apps/api/src/index.ts` counts as level 2: mounting a route is composition, and the isolation suite still proves that no company route under `/api/t/:slug` skips the membership check. The rest of that file (the Worker's `fetch` and `scheduled`, the environment parsing, the debug gate, a router mounted elsewhere), and an `app.all` or `app.mount` route even under `/api/t/:slug` (the suite tests no `ALL` route), are not plain composition and the suite does not see them, so the reviewer's security pass reports a change there as a level 1 finding and the person merges. The other level-1 entries were reviewed and each decides a rule, so they stay. [critical-paths](../procedures/critical-paths.md) marks that entry with a `no-customers: level 2` tag.
  - It is not one of merge's own gates, so the App merges such an S or M PR with the `security` pass at the head; "every level-2 path is today also an own gate" (point 1) now holds only for the paths of the level-2 list.
  - The threat model goes by what changes, not by the path: it is required when a ticket changes a critical rule (how the session is validated, who sees which company, what each role allows, the limits, billing), whatever its size; adding something beside a rule without changing it does not require it. This changes point 8 of [ADR-0093](0093-agents-and-harness.md) ([threat-model](../procedures/threat-model.md)).
  - The classification by size of the mode changes too (Update of the same date in [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md)).
  - At the pilot, with the switch off, level 1 forces `size:L` again and `apps/api/src/index.ts` is level 1 again.
- 2026-12-16 (the person, ticket 500): **who opens the PR, and how the review is asked** (how it is asked: superseded by the Update "after the first PR" below). The person, 2026-12-15: first «hagamos eso en esta etapa» with their own token, then the same day a machine account instead («sí, díselo a product»), so what the person does on GitHub stays theirs; and to stop commenting `@coderabbitai review`, since CodeRabbit's comment now carries a box that asks for the review. This replaces "The App opens the PR and asks for the review" of point 1 while the switch is on (the exception to ADR-0093 is in its Update of the same date):
  - **The machine account opens the PR.** With the switch on, no `--by-person` and its token in `~/.workampo/agent-pr-token`, `pnpm work pr` opens the PR with the machine account (a user, so CodeRabbit reviews it); the App adds the labels (the account opens the PR and nothing else; it has the Write role, its token only «Pull requests»: ADR-0093, second Update of this date), posts the "Plan" and "Progress" comments and moves the card, as before. Without the token, or with it expired or rejected, it prints the person's `gh pr create` and says why; within 7 days of the expiry it opens the PR and warns with the date. `work.appOpensPrs` stays: with it on and no machine account, the App opens the PR, as before.
  - **The review is asked by ticking the box.** CodeRabbit's comment on the PR has a «Trigger review» task box. `pnpm work pr` ticks it as the App after opening the PR (or on a rerun in the mode), and `pnpm work review` does it on any poll in the mode when no request was made (the comment was not there yet, or the PR was opened by the person); the review is still asked once: never when a request was already made (a trusted comment, a review by CodeRabbit, the box ticked, or a trusted edit of that comment). A trusted edit of the box's comment counts as a request at its time, read from the comment's edit history, for the wait and the backup reviewer. If the App cannot tick it, or CodeRabbit does not react within 5 minutes of the tick, the App comments `@coderabbitai review` and the output says so, to note it in the issue. Outside the mode the person ticks the box instead of commenting.
  - **At the pilot**, with the switch off, the token is not used and the person revokes it.
- 2026-12-16 (the person, ticket 500, after the first PR): **the machine account asks for the review, with a comment.** The point "The review is asked by ticking the box" of the previous Update changes: CodeRabbit ignored the App's tick on PR #511 and started within a minute of the person's, and its limit removes the box from its comment. The person: «Comenta la cuenta máquina». The machine account comments `@coderabbitai review` on the PR it opened: `pnpm work pr` right after opening it, `pnpm work review` on a poll when no request was made, once more only when the request is spent (a limit notice newer than it has run out, or CodeRabbit put a fresh unticked box after it while its check is idle). The App never ticks the box nor comments the request; without the token, or outside the mode, the person ticks the box. The exception to ADR-0093 is in its Update of the same date.
- 2026-12-16 (the person, ticket 507): **a fast path for small fixes** (the person: «prefiero el flujo pa prd y ticket que crean algo nuevo o un cambio grande / pero no para arreglos pequeños, se va todo el tiempo en cosas del flujo»). A tweak of the flow, the harness or the configuration, or a small change to a feature already built, is done at once by the session the person talks to, with a minimal ticket in the new permanent PRD #508 "Arreglos rápidos" (in `work.unorderedPrds`), in a free ticket folder, with no ticket session, phases, plan, verification package or stops; one `reviewer` pass and the usual merge gates. A new screen, pattern or component, a new business rule, a migration, a level-1 critical path or an ADR decision the person has not given takes the full flow ([cycle](../process/cycle.md#fast-path)). This rule itself was applied through the fast path (the person: «si, escribela pero que sea lo primero rapido sin pasar por un ticket, directo aplicar esto»).
