---
status: accepted
date: 2026-12-11
related: [16, 24, 34, 35, 37, 39, 40, 79, 91, 92, 93, 99, 100, 101]
---

# ADR-0094: Product documents, PRDs, tickets and their order

## Context

Consolidation of the third topic of the batch in [ticket 400](https://github.com/worKampo/workampo/issues/400), done in [ticket 423](https://github.com/worKampo/workampo/issues/423), by the rule of [ADR index](README.md) ("Consolidating", ticket 399). It holds everything still in force of [ADR-0024](archive/0024-vision-domains-prds-and-tickets.md), [ADR-0034](archive/0034-prds-slicing-and-ticket-format.md), [ADR-0035](archive/0035-technical-work-and-bootstrap-prd.md), [ADR-0037](archive/0037-roadmap-board-and-wip-limit.md) and [ADR-0091](archive/0091-every-issue-has-a-parent-prd-and-prds-are-ordered.md), with their Updates applied. They are in the [archive](archive/README.md): read this one, not them. The cycle of each ticket is [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md); the agents, [ADR-0093](0093-agents-and-harness.md).

GitHub does not define "PRD" or "ticket": they are this project's own words over issues and sub-issues. One concept should be both the product document and the grouper of tickets. In a generic base almost every user story starts with "As an admin…" and the role adds little, so the user-story format is dropped. Until 2026-12-10 an issue could live outside any PRD (a standalone `chore`, a bug, a note kept for later) and stayed in Ready for ever, because nothing ranked it against the PRDs; the real order of the work lived in the coordinator's head and in the roadmap text of the vision, which nothing checked (the person, 2026-12-10, ticket 391).

## Decision

### 1. Concepts

| Concept | Lifetime | In GitHub | In the repo |
|---|---|---|---|
| **Vision** | Living | none | `docs/product/vision.md`: vision, language, global non-functional requirements, roadmap |
| **Living spec** | Permanent | the label `area:<domain>` of a domain | the current behaviour, one file per domain, in the module that owns it ([ADR-0079](archive/0079-modules.md)); it is also the **change spec**: the diff of the living spec in the ticket's PR (the new or changed rules carry `@wip(#n)` on the branch and `@issue(#n)` once the PR is open, [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md); the why is in the issue; frozen from its approval) |
| **PRD** | Temporary (weeks); closed when its outcome is met | Parent issue `type:prd`: the PRD is its body | none |
| **Ticket** | One branch, one PR, one commit | Sub-issue of a PRD; intent in its body | no folder |
| **Task** | Hours | Checkbox in the ticket's issue | row of `tasks.md` (temporary on the branch) |

PRDs and tickets have no folder: they live in their issues. `plan.md`, `tasks.md` and `PROGRESS.md` are temporary files of the branch ([ADR-0016](0016-procedure-harness.md)). Branches use the issue number without leading zeros. The **`area:` label is mandatory on every ticket**: a domain says which living spec to update; a support label (`platform`, `content`, `backoffice`) has no living spec and only filters the board. **Documentation rule**: every ticket that changes or clarifies current behaviour updates the living spec of its domains in the same PR, in S too; the spec reviewer checks it.

### 2. Every issue has a parent PRD, and PRDs are done in order

- **Every ticket and note is a sub-issue of a PRD**, whatever its type: feature, bug, chore or spike. There is no standalone ticket or note. A PRD is not a ticket and has no parent PRD: the chain of PRDs is the root. A note ("Pendiente de refinar", [refinement](../procedures/refinement.md#firm-ticket-or-note)) is a sub-issue of the PRD it would belong to, or of "Diferido técnico". The board groups by parent and `pnpm work` reads the PRD from the ticket's parent.
- **Three kinds of PRD**:
  - **Product PRD**: with its P1 and the examples of its tickets ([point 3](#3-the-prd-cycle-slicing-and-ticket-format)).
  - **Technical PRD** (`area:platform`): code structure, the harness, the production launch, or a platform goal with a measurable outcome (for instance backups and recovery: restore any database in under 4 hours with a loss of at most 24 hours). Its P1 is short (problem, scope and order, no user examples); its P2 is the list of its tickets in order. Its tickets are chores or the product tickets that fit it.
  - **Permanent PRDs**, with no order and never closed: **Mantenimiento** takes what is urgent and cannot wait for any PRD (a failure in production, a finding of a review) and is done as soon as possible; **Diferido técnico** takes the technical items that are not important now and is the last one. At the end of the MVP each moves to the next milestone. Closing their last ticket does not close them nor move their card to Done ([lifecycle](../process/cycle.md#prd-lifecycle)); the Definition of Ready asks of their issues no number, only «sin posición: PRD #n».
- **Technical work enters** in one of three ways: tasks inside the ticket that requires it (an invitations table, configuring the mail provider); a technical PRD whose tickets are chores; or the technical PRD it belongs to, or "Diferido técnico", for a small technical item (tuning Renovate, bumping Node, adding a secret). Everything carries `area:platform`, and `docs/platform.md` describes the current environments, pipelines, backups and alerts. The "Done when" of a chore is always observable ("a test PR passes CI", never "CI configured"). Recurring tasks are a runbook in `docs/runbooks/` plus a scheduled Action that opens the issue when it is due. Scripts that need admin permissions (rulesets, Environments, creating Cloudflare resources) are written by the agents and run by the person with their own token; manual steps are marked 🧑 in `tasks.md` and the issue's checklist, and the agent never handles credentials ([ADR-0093](0093-agents-and-harness.md)). Configuration lives as code: `.github/labels.yml` synced, rulesets applied by script, Cloudflare resources declared in wrangler and created by script.
- **Origin and parent of each ticket**: a `feature` comes from slicing; a `chore` or `spike` from slicing or from a technical PRD; a `bug` from tests, staging, production or users, in its PRD if it is still open, otherwise in Mantenimiento.
- **One order, one source that GitHub shows**:
  - **Between PRDs**: the chain of "blocked by". Consecutive PRDs of a milestone block each other, so the first open PRD of the chain is the one being done.
  - **Inside a PRD**: the order of its sub-issues, from top to bottom; the "Orden" section of the PRD body is a summary of it. Value and risk decide that order when the PRD is sliced.
  - The roadmap of the vision (Now / Next / Later, no committed dates, reviewed in the monthly review of [ADR-0040](0040-process-metrics-and-monthly-review.md)) and the board's Ready column are mirrors of that chain, never another source; an out-of-date vision is a documentation bug, not a second plan.
- **Refinement enforces the order**: PRDs are sliced one at a time, in the order of the chain, **one PRD ahead**: by the moment implementation enters a PRD, the next one has its P1 and P2 done and its tickets in Ready, and the one after starts slicing only then, so the limit of one PRD in slicing holds. Every new ticket is placed in its position when it is created and its "Refinement" comment says it ("3 de 8 en PRD #381"). No ticket depends on something that comes after it: the later thing moves up or the tickets are reordered. The tool checks it: `pnpm work start` refuses a ticket out of order unless given `--out-of-order "<reason>"`, which the App comments on the issue. A ticket with no parent PRD, or one that is not among its PRD's sub-issues, starts with a warning instead: its own place is not checked, though its blockers and the MVP rule still are ([work](../procedures/work.md#order)).
- **Urgent things do not wait**: a production failure or a review finding goes to Mantenimiento and does not follow the chain; the Release rules of [the cycle](../process/cycle.md#loops) say how it is fixed.
- **Bootstrap**: the exceptions for the first PRD, "Working foundation" (tickets without a prior issue, the person making the commits until the GitHub App existed), are history and no longer apply ([bootstrap](../process/bootstrap.md)). The "Backups and recovery" PRD is mandatory before opening to real customers, together with the pentest of [ADR-0093](0093-agents-and-harness.md).

### 3. The PRD cycle, slicing and ticket format

- **PRD instead of epic**: what is global lives in the vision and every PRD inherits it. A PRD has no branch or PR: it is written and approved in the body of its issue and its status goes in a "Progress" comment. The decisions made while writing it go in its sections, not in a separate one.

| Step | Who | Result | Moment |
|---|---|---|---|
| P1. **Write PRD** | The product session ([ADR-0093](0093-agents-and-harness.md)), with a navigable prototype recommended for a new interface and the threat model if it applies; debate with the person | Body of the `type:prd` issue | 🧑 Moment 1: approve the PRD |
| P2. **Slice** | The product session, with the procedure [slice-prd](../procedures/slice-prd.md), at `max`; debate with the person in as many rounds as needed | Ticket map in the PRD's issue: value, size (S/M/L, [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md)), dependencies, **position**; per ticket, intent and final numbered examples (E1, E2…) | 🧑 Moment 1: approve the slicing and the examples of all tickets at once |
| P3. **Create tickets** | The product session | Sub-issues with template, labels, dependencies and position | none |

- **PRD template** (issue body): Problem · Users · Hypothesis (optional) · Goals and metrics · Appetite (maximum scope) · Requirements · Non-functional (own) · Solution sketch · Assumptions and risks · Non-goals · Launch criteria · Tickets. Content in Spanish; headings in English. **Hypothesis and outcome review** (outcome-driven in its minimal version): an optional hypothesis "We believe that [change] will make [users] [behaviour]; we will know when [metric] reaches [threshold] in [period]"; if the PRD has one, closing it adds an "Outcome review" comment with the result and the decision (continue, adjust or withdraw), which feeds the roadmap; without a hypothesis there is no review.
- **Slicing rules**: vertical slice (interface, API and data; something visible); **walking skeleton** first (the minimal happy path end to end); patterns by flow step, from simple to complex, by data variation, by role, by operation; every ticket deployable on its own (behind a flag if needed) and INVEST; order by value and risk; a `chore` only when no vertical slice is possible and justified. PRD requirements do not map one to one to tickets. If the test list of a ticket turns out long, the ticket was too big and is cut finer.
- **Ticket format: capability plus examples.** The examples are in Gherkin (`Given` / `When` / `Then`, Specification by Example), **without Cucumber**, and are the ticket's acceptance criteria: final and numbered in the issue (E1, E2…, approved at moment 1) → living spec on the branch with its final `@id` (`pnpm specs:ids`) → protected acceptance scenarios and failing tests → each with its test green in the matrix CI generates (the "Verification" comment). The source of truth by moment: the approved examples in the issue (moment 1); on the branch, the diff of the living spec, which must match them; the issue keeps the capability, the intent and the task checklist.
- **Issue templates** (`.github/ISSUE_TEMPLATE/`, headings in English):

| Type | Label | Sections |
|---|---|---|
| PRD | `type:prd` | The PRD template |
| Feature | `type:feature` | Capability · Value · Context (job story optional) · Intent · Examples (Gherkin, E1, E2…) · Out of scope · Depends on · Tasks; the size in the `size:` label |
| Bug | `type:bug` | What happens · Expected (Gherkin, which becomes the regression test) · Steps to reproduce · Environment · Severity ([ADR-0039](0039-operations-and-incidents.md)) · Evidence |
| Chore | `type:chore` | What · Why not vertical · Manual steps (🧑) · Done when (observable) |
| Spike | `type:spike` | Question · Timebox · Outcome (a decision or an ADR, not code) · Out of scope |

- **Tasks in GitHub**: `pnpm plan:sync` writes `tasks.md` as a checklist in the issue; only `tasks.md` → issue, nobody edits the checklist by hand; new Verify tasks are added to `tasks.md` and synced again. The `Status` column (`todo` / `doing` / `done`) is updated by the orchestrator when starting and when making each task's commit. When the PR is opened `tasks.md` is deleted and the checklist becomes the source: the orchestrator adds and ticks the review tasks there. The format is GitHub task-list syntax, lowercase `[x]` and no extra spaces (otherwise GitHub neither draws the checkbox nor counts progress): `- [x] T1 · Failing tests: invitations`, `- [ ] T3 · POST /invitations endpoint · 🔄 in progress`. In an S ticket with no `tasks.md` the checklist is the source and the orchestrator ticks it directly.
- **Dependencies between tickets**: GitHub's native "blocked by" relation.
- **Definition of Ready** ([definition-of-ready](../process/definition-of-ready.md)): capability, value and at least one example; the slicing of its PRD approved, with the ticket's position in it; dependencies resolved or planned; the size confirmed (`size:` label). **Definition of Done** ([definition-of-done](../process/definition-of-done.md)): the close of [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md) (a clean observation window of the Release, or the green staging deploy in pre-launch mode).

### 4. The board and the work-in-progress limit

Continuous flow (Kanban), no sprints. **GitHub Projects**, columns by ticket state: Backlog → Ready (meets the Definition of Ready) → Define → Build → Review (PR open) → Staging → Release (in production, under observation) → Done (clean observation window). A **"Waiting on"** field (person or agent), which the orchestrator updates when it reaches a moment or a stop, to filter from any device. S tickets go from Ready to Build without Define. **WIP limit**: at most 2 tickets in Build at a time and 1 PRD in slicing; before starting something new, finish what is in progress. PRDs show in the view grouped by parent, with the progress of their sub-issues. What is in progress is visible on the board and in `pnpm work status`, never in `master`. `pnpm work` moves the cards up to Review (and `pnpm work board move` anywhere); the deployment workflow moves them to Staging, Release and Done.

## Consequences

- Nothing stays in Ready for ever without a place: each issue is in a PRD and in a position. Every PRD closed is a finished block.
- A PRD with few tickets is allowed (a technical one may have two); a ticket that fits no PRD means a PRD is missing, and it is proposed before the ticket is created ([slicing](../procedures/slice-prd.md#when)).
- The user-story format is discarded; PRD requirements do not map one to one to tickets.
- The map applied to GitHub on 2026-12-10 (PRD #379 → #380 → #381 → #71 → #11 → #382 → #16 → #17 → #14 → #15 → #383 in the MVP; #384 Mantenimiento and #390 Diferido técnico permanent) is a snapshot: the chain on GitHub is the order.

## Updates

- 2026-12-13 (the person, ticket 450): **the order is per lane**. PRDs go in two lanes, each with its own order and at most one ticket in progress: the **technical lane** is the PRDs with the label `lane:technical` (today PRD #380, PRD #384 and PRD #390), the **product lane** every other PRD; a ticket is in its PRD's lane, a ticket with no PRD in the product lane. A "blocked by" between PRDs of different lanes is ignored for good, in both directions, by `pnpm work start`, `next` and `order`: the chain of each lane is its PRDs and the blockers inside it. The earlier-sub-issues rule and the milestone rule (no Post-MVP while MVP PRDs are open) are unchanged, and the milestone rule stays global. `start` refuses a ticket when another open ticket of its lane is in a ticket folder; `--out-of-order` skips only the order inside the lane, never that limit. A ticket is in progress until its issue closes, so one whose PR waits for the person keeps its lane. `next` gives one ticket per lane, `order` the path of each lane, `status` what is in progress in each; `board sort` and the board's Ready column keep the single chain. It is a trial for the rest of PRD #380, measured at its end ([cycle](../process/cycle.md#sessions-and-folders)); the WIP limit of point 4 (2 tickets in Build) is unchanged.

- 2026-12-14 (the person, debate with the product session, PRD 380; tickets 473 and 476): **the stages of the product**. The roadmap said the MVP was "what the first customers need to try the tool". Without a business module the platform alone (company, structure, users) lets nobody do anything. The person: "a real MVP with at least one business module" and "Ganado before production; without it there is only company, structure and users, and nobody does anything with that".

  | Stage | What it is |
  |---|---|
  | **MVP** (phase 1, the platform) | Company, structure, users, backoffice, web and legal, with our own login |
  | **MVP phase 2** | The first business module, Ganado: a base PRD and then subordinate PRDs |
  | **Pilot** | The first real customer, not charged, after both phases |
  | **Launch** | Customers who pay |

  - Both phases live in the `MVP` milestone, and Ganado goes before "Salida a producción" in the PRD chain (PRD 474 "Login propio" and PRD 475 "Ganado" before PRD 383). Whatever is not in the MVP stays in `Post-MVP`.
  - Ganado starts with a broad debate with the person, goes on with the slicing into PRDs by topic and then each PRD is cut into tickets. The person: "we must have a spike, a moment of broad debate for Ganado, slice it into PRDs by topic, then each PRD into tickets" and "maybe one base and then others subordinate".
  - The login, the email and the domain that go with these stages are in [ADR-0100](0100-identity-and-data-residency.md); the public code of the business modules, in [ADR-0101](0101-public-repo.md).
- 2026-12-20 (the person, note 585): **tickets of half a day, cut by pieces, and each note where it is needed first.** With the PR cut at the end of a layer (note 578), the PR size no longer bounds a ticket; the session does, since a session of many hours is compacted and loses detail. The person: «ojala que cada ticket no pase de medio dia / imagino una funcionalidad con pagina tabla drawer y otras cosas / un ticket seria pagina + tabla sin drawer / otro ticket solo drawer con todo lo que toca / y un 3ro con otros detalles adicionales / cada ticket crea lo que necesite de todas las capas», and before: «hay que seguir haciendo un buen slicing de PRD … darle todas las vueltas antes del slicing para que este todo bien claro». Point 3's slicing rules gain four, added here: half a day at most, cut by the pieces of the feature, the states with their piece, the PRD clear before slicing ([slice-prd](../procedures/slice-prd.md)). On where an issue goes, the person: «mejor asi, cada nota o ticket donde se necesita por primera vez, quizas un tag para decir si pertenece a harnesso o a estructura de codigo o clasificaciones asi, pero ubicado en el orden que se necesita?»; so it replaces what point 2 says of technical work: a note or ticket with a clear consumer goes in the PRD that needs it first, before the first ticket that depends on it; with none, in a permanent PRD: what is urgent in Mantenimiento (PRD #384), a stumble of the harness that already hurts in Arreglos rápidos (PRD #508), a technical item with no hurry in Diferido técnico (PRD #390). The new label `area:harness` marks how we work (the flow, the agents, hooks, the pre-commit, the commands of `pnpm work`): a technical PRD or technical work about it carries it instead of `area:platform`, which stays for the code structure and the infrastructure.
- 2026-12-22 (the person, note 620): **the MVP in three phases, and a stop at the end of each PRD.** The chain of GitHub already had the backoffice, the web and legal, our own login, the data deletion, the backups and the launch behind Ganado, while the update of 2026-12-14 counted them in phase 1. Asked whether to call them phase 3 or to move them back before Ganado in the chain, the person chose «Llamarlos fase 3». These stages replace the ones of 2026-12-14; the pilot and the launch stay as they were, the pilot after the three phases.

  | Stage | What it is | PRDs |
  |---|---|---|
  | **MVP phase 1** | The basics: company, structure, team and settings, with the code structure, the harness and the app's patterns | #71, #379, #602, #380, #381, #11, #382 |
  | **MVP phase 2** | Ganado | #475, #478 to #483 |
  | **MVP phase 3** | What is missing before the pilot: backoffice, web and legal, our own login, deletion and data rights, backups and the launch | #14, #15, #474, #16, #17, #383 |

  - The three phases live in the `MVP` milestone; whatever is not in the MVP stays in `Post-MVP`. The PRDs are listed in the order of the chain on that day; the chain on GitHub is the order.
  - **A stop at the end of each PRD** (the person, 2026-12-23: «sera una practica al terminar cada prd una parada para pulir temas variados»): when a PRD closes with its last ticket, the next one does not start by itself. The product session proposes a list of loose items, the person chooses, the delivery session opens them one at a time, and the stop ends when the person says what comes next; a queue ordered with «comienza» stops there too ([lifecycle](../process/cycle.md#prd-lifecycle)). The first one is at the end of PRD #602.
