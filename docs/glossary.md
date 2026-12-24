# Glossary

One term per concept, grouped as in [ADR-0036](adr/0036-language-and-glossary.md). Each entry gives the meaning here, its GitHub equivalent when it has one, and the ADR that decides it. Language policy: [vision](product/vision.md).

## Product

### company

A business that uses the product; the unit that owns data and a public landing. Code name: tenant. [ADR-0094](adr/0094-product-prds-and-order.md).

### user

A person with an account (persona); one user can belong to several companies. Their name, email, avatar and [code](#code-altkey) live in `DB_GLOBAL` (`core_users`) and only they edit them; each company reads a copy. [ADR-0054](adr/0054-roles-and-permissions.md), [ADR-0095](adr/0095-company-people-live-in-their-shard.md).

### member

A [user](#user) inside one company (miembro), kept in that company's shard (`core_members`): the membership's status (its source of truth), the company's own data about the person and a read-only copy of the person's data. It carries no role: roles are [assignments](#assignment). [ADR-0095](adr/0095-company-people-live-in-their-shard.md), [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### membership

The index row of a user in a company (índice), in `DB_GLOBAL` (`core_memberships`): which companies a user can enter, with copies of the [member](#member)'s status and the user's main role for the company switcher. No name or email. [ADR-0095](adr/0095-company-people-live-in-their-shard.md).

### role

What a member may do in a company, given by an [assignment](#assignment) on a [unit](#unit): `owner`, `admin`, `member` or `viewer` among the system roles. [ADR-0054](adr/0054-roles-and-permissions.md), [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### unit

A node of the company's tree of sites, areas or groups, kept in the shard; the company has one root unit whose id is the company id. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### assignment

A role given to a member on a unit (acceso), kept in the shard; one per member and unit, and the owner holds it on the root unit. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### main role

A member's role on the root unit (rol principal), the one the company switcher shows; none when they hold no access there. Copied into the [membership](#membership) when an access on the root is given, changed or removed. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### leaving

The status of a membership and its member while the person is being removed from the company (saliendo): it lets them in nowhere from that instant, and they cannot be invited again until the cleanup ends. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### removed

A person whose removal finished (quitada): their accesses, their member and their membership are deleted, so a new invitation with the same email fits. Not a status: no row is left. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### main contact

The member the company is addressed through; data in `core_company_contacts`, not a role, and it grants no permission. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### staff

The platform team, separate from company roles; it has two roles, Administrator and Support, joins by invitation from a page of the backoffice and enters a company through "Enter as". [ADR-0088](adr/0088-backoffice-staff-joins-by-invitation-with-a-role.md), [ADR-0050](adr/0050-enter-as-staff-impersonation.md).

### tenant

Same as company; the word used in code and routing (`resolveTenant`, `tenant_id`). [ADR-0005](adr/0005-dual-resolve-tenant.md).

### slug

The company's unique short name, chosen by the company and changeable; the only company address stored in the database, hosts and URLs (`/c/<slug>/…`) are derived from it. Not the [code](#code-altkey), which never changes. [ADR-0005](adr/0005-dual-resolve-tenant.md), [ADR-0095](adr/0095-company-people-live-in-their-shard.md).

### code (`altKey`)

The short, random, unique id that reaches a person, «Código» on screen: three consonants, a hyphen and four digits (`BKR-4827`), stored in `alt_key`. Each user and each company has one, and it never changes; the long `id` stays the key between systems. [ADR-0095](adr/0095-company-people-live-in-their-shard.md), [ADR-0098](adr/0098-code-conventions-and-api.md).

### landing

The company's public page, made of sections rendered to HTML in the Worker. [ADR-0004](adr/0004-landings-rendered-in-the-worker.md).

### record (ficha), form, panel, settings page

The kinds of surface for editing, told apart by how they save (the person, 2026-12-12, 2026-12-16 and 2026-12-18; tickets 349, 453 and 542; [ADR-0104](adr/0104-how-editing-saves.md)). A **record** (ficha) shows one record; each of its data saves on its own when it changes (a text with the field that saves itself), with a toast and «Deshacer»; data that only make sense together are a group with the save bar under it. A **form** gathers fields that save together, ending in the save bar with «Cancelar» and its button (creating: «Crear unidad», «Invitar»). The **panel** is the side container (drawer) that carries a record or a form, and gets that type. A **settings page** holds rows of loose options of a company, an account or a module, each saved on its own, like a record's data. A record may also be a page, and a form a page or a short dialog. The save bar has only two sizes, a create form's and a group's, never one for a whole page in edit mode; risky actions are one line of small red-bordered buttons at its end. [patterns](design/patterns.md#record-and-form-panels).

### status badge

The one badge a state always is, with the same name, colour and dot on every screen; it comes from `StatusBadge`, never from a screen's own choice. [components](design/components.md#status-badge), [patterns](design/patterns.md#colour-with-meaning).

## Process

### vision

`docs/product/vision.md`: vision, language policy, global non-functional requirements and roadmap; every PRD inherits it. [ADR-0094](adr/0094-product-prds-and-order.md).

### domain

A business context with its own rules and vocabulary and a living spec: `access`, `companies`, `billing`, `public-site`. GitHub: label `area:<domain>`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### support label

An `area:` label without a living spec that only filters the board: `platform` (code structure, infrastructure), `harness` (how we work: flow, agents, hooks, `pnpm work`), `content`, `backoffice`, `ganado` (the PRDs of the Ganado module, G1 to G7, and their tickets). GitHub: labels `area:platform`, `area:harness`, `area:content`, `area:backoffice`, `area:ganado`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### PRD

Temporary product document and parent of its tickets; closed when its outcome is met. GitHub: parent issue labelled `type:prd`; the PRD is its body. [ADR-0094](adr/0094-product-prds-and-order.md).

### lane

One of the two orders of tickets that run in parallel, each with at most one ticket in progress: the technical lane (PRDs labelled `lane:technical`) and the product lane (every other PRD). A ticket is in its PRD's lane. GitHub: label `lane:technical` on the PRD. [ADR-0094](adr/0094-product-prds-and-order.md).

### hypothesis

Optional PRD statement: "we believe that [change] will make [users] [behavior]; we will know when [metric] reaches [threshold] in [period]". GitHub: section of the PRD issue body. [ADR-0094](adr/0094-product-prds-and-order.md).

### outcome review

Comment added when closing a PRD that had a hypothesis, with the result and the decision (continue, adjust or withdraw). GitHub: "Outcome review" comment on the PRD issue. [ADR-0094](adr/0094-product-prds-and-order.md).

### ticket

One branch and one PR, or several [parts](#part-pr-k) when its PR would pass 100 reviewable files; one squash commit per PR. Its intent is the issue body and its change spec is the living-spec diff. GitHub: issue (always a sub-issue of a PRD). [ADR-0094](adr/0094-product-prds-and-order.md), [ADR-0102](adr/0102-no-customers-mode-and-fewer-stops.md).

### ticket size (S/M/L)

Risk and process class of a ticket, set by three questions in order and confirmed by the person (in the no-customers mode, set by the agent alone); it decides how much work and automatic review precede moment 2. GitHub: label `size:S`, `size:M` or `size:L`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### critical path (level 1, level 2)

A path listed in [critical-paths](procedures/critical-paths.md). Level 1, the critical product (session, isolation, migrations, billing, secrets), requires `size:L` and the person's merge; level 2, the harness and the infrastructure, takes any size with the reviewer's `security` pass. In the no-customers mode level 1 takes any size too, with the `security` pass and the person's merge, and `apps/api/src/index.ts` counts as level 2 only for mounting routes under `/api/t/:slug` (every migration stays level 1): the `security` pass treats the rest of that file, an `app.all` or `app.mount` route and a router whose paths or methods leave that prefix as level 1 ([review](process/review.md#security-checklist)). A change of only comments or blank lines does not count, except a line break that changes the code (JS, TS) and a directive comment (`@ts-`, `biome-ignore`…); globs match ignoring case. Merge's own gates (`OWN_GATES`) include every path of the level-2 list; what only drops to level 2 in the no-customers mode is not an own gate, so the App merges it in S and M with the `security` pass, unless that pass finds one of those level 1 changes. [ADR-0102](adr/0102-no-customers-mode-and-fewer-stops.md).

### task

A piece of a ticket worth hours, committed one by one. GitHub: checkbox in the ticket's issue (row of `.work/tasks.md` on the branch). [ADR-0094](adr/0094-product-prds-and-order.md).

### wave

A group of tasks after which `pnpm check` must be green; the first wave is the failing tests. [ADR-0017](adr/0017-verifiable-harness.md).

### living spec

`modules/_core/docs/<domain>.md`: the current behaviour of a domain, always up to date. See [`modules/_core/docs/README.md`](../modules/_core/docs/README.md). [ADR-0094](adr/0094-product-prds-and-order.md).

### change spec

The diff of the living spec in the ticket's PR: what changed; frozen from its approval. GitHub: PR diff. [ADR-0094](adr/0094-product-prds-and-order.md).

### @wip / @issue / @id

Gherkin tags of the living spec: `@wip(#n)` rule under construction (never in `master`), `@issue(#n)` last issue that changed the rule, `@id:<domain>-<issue>-<n>` stable identifier of an example. GitHub: issue number `#n`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### moment

One of the three points where the person intervenes, the same for every size: 1 ask (approve examples), 2 check (approve the PR; in the [no-customers mode](#no-customers-mode) it no longer blocks S and M), 3 publish (approve production). [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### mandatory stop

One of the six cases where the agent must stop and ask between moments: behaviour ambiguity, irreversible action, new cost or provider, uncovered critical zone, stuck, the design of a new screen, pattern or component not yet approved. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md), [ADR-0102](adr/0102-no-customers-mode-and-fewer-stops.md).

### no-customers mode

The cycle until the pilot, while there are no customers: the agents' App merges S and M PRs (the [machine account](#machine-account) opens the PRs, or the person without its token: CodeRabbit skips a bot's PR without a paid seat) outside level 1 with `pnpm work merge` when every gate passes; moment 2 no longer blocks. Switch: `work.noCustomers` in `project.yaml`, with the App in the bypass of the `master` ruleset. [ADR-0102](adr/0102-no-customers-mode-and-fewer-stops.md).

### verification package

What the orchestrator publishes on reaching moment 2: how to start it, test list, what was checked, decisions made, what is not verifiable locally, code worth looking at. GitHub: "Work log" comment on the issue. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### protected acceptance scenario

A Playwright end-to-end test per approved example, written before the implementation by someone other than the implementer, and reopened only with `/reopen-acceptance`. [ADR-0093](adr/0093-agents-and-harness.md).

### walking skeleton

The first slice of a PRD: the minimal happy path end to end. [ADR-0094](adr/0094-product-prds-and-order.md).

### learning

A 1-3 line entry in `docs/learnings.md`: when it applies, rule, why, link. GitHub: proposed in the issue's closing comment. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### Definition of Ready / Done

The checklists a ticket meets to enter Ready ([definition of ready](process/definition-of-ready.md)) and to be Done ([definition of done](process/definition-of-done.md)). GitHub: board columns Ready and Done. [ADR-0094](adr/0094-product-prds-and-order.md).

## Delivery

### PR

Pull request: one ticket, or one [part](#part-pr-k) of it, squash-merged into `master`; carries the "Plan" and "Verification" comments. GitHub: pull request. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### part (PR k)

One of the several PRs in a row of a large ticket: it works on its own, with CI green and at most 100 reviewable files. From the second, its title ends in `(PR k)` and its body says `PR k of the ticket`. While more parts follow, the issue carries the label `pr:more`, and nothing closes the ticket. GitHub: pull request, label `pr:more`. [ADR-0102](adr/0102-no-customers-mode-and-fewer-stops.md).

### machine account

The GitHub user for the agent that opens the ticket's PR in the [no-customers mode](#no-customers-mode) and comments `@coderabbitai review` on it, and nothing else, so CodeRabbit reviews it; the App does everything else. Its token lives in `~/.workampo/agent-pr-token` and only `pnpm work pr` reads it. GitHub: user (Spanish: cuenta de máquina). [ADR-0102](adr/0102-no-customers-mode-and-fewer-stops.md), [ADR-0093](adr/0093-agents-and-harness.md).

### trigger box

The «Trigger review» task box in CodeRabbit's comment on a PR: ticking it asks for the review once, in place of the comment `@coderabbitai review`; the person ticks it, since CodeRabbit ignores a bot's tick, and the box is gone while CodeRabbit's limit is in force (in the no-customers mode the machine account comments the request instead). GitHub: task list item in an issue comment (Spanish: la casilla de CodeRabbit). [ADR-0102](adr/0102-no-customers-mode-and-fewer-stops.md).

### CI

The automatic checks on every PR (`pnpm check`, traceability, example-to-test matrix). GitHub: GitHub Actions. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### staging

The real platform with real services where each merge is deployed automatically before production. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### release

A version in production under observation until the window closes. GitHub: board column Release. [ADR-0094](adr/0094-product-prds-and-order.md).

### rollback

Returning a Worker to a previous version; it does not revert data or schema. GitHub: `wrangler rollback`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### revert

Undoing a merge on `master` when staging fails and it is not fixed right away. GitHub: revert of the squash commit. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### hotfix

Urgent production fix (SEV1/SEV2) that passes through staging; follows the S path. GitHub: branch `hotfix/<issue>-<slug>`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### bugfix

Fix of a bug that did not reach production or can wait; normal cycle. GitHub: branch `bugfix/<issue>-<slug>`, label `type:bug`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### feature flag

A switch that separates deploying from activating; the catalog lives in `DB_GLOBAL`. [ADR-0009](adr/0009-catalog-flags-and-sessions-in-d1.md).

### expand/contract

Three-step migration pattern (expand, migrate, contract) so that a rollback never meets an incompatible schema. [ADR-0033](adr/0033-expand-contract-migrations.md).

### observation window

Period after release that must stay clean before the ticket is closed. It lasts 24 hours (docs/runbooks/deploy.md). GitHub: ticket moves to Done when it closes. [ADR-0094](adr/0094-product-prds-and-order.md).

## Operations

### SLO

Service level objective: API availability 99.5 % monthly, latency p95 under 500 ms. [ADR-0039](adr/0039-operations-and-incidents.md).

### SEV

Incident severity, 1 to 3, that decides the response. GitHub: label `sev:1` to `sev:3`. [ADR-0039](adr/0039-operations-and-incidents.md).

### incident

A production failure tracked until fixed. GitHub: issue labelled `sev:*`. [ADR-0039](adr/0039-operations-and-incidents.md).

### postmortem

Blameless review for SEV1 and SEV2 with timeline, impact, root cause and actions; actions become tickets. GitHub: issue. [ADR-0039](adr/0039-operations-and-incidents.md).

### runbook

Step-by-step operation guide in `docs/runbooks/`: deploy, rollback, D1 restore, secret rotation, domain purchase. [ADR-0039](adr/0039-operations-and-incidents.md).

### DORA

Four delivery metrics (deployment frequency, lead time, change failure rate, time to restore) computed from GitHub. GitHub: computed from GitHub. [ADR-0040](adr/0040-process-metrics-and-monthly-review.md).
