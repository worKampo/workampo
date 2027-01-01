# Glossary

One term per concept, grouped as in [ADR-0036](adr/0036-language-and-glossary.md). Each entry gives the meaning here, its GitHub equivalent when it has one, and the ADR that decides it. Language policy: [vision](product/vision.md).

## Product

### company

A business that uses the product; the unit that owns data and a public landing. Code name: tenant. [ADR-0094](adr/0094-product-prds-and-order.md).

### user

A person with an account (persona); one user can belong to several companies. Their name, email, avatar and [code](#code-altkey) live in `DB_GLOBAL` (`core_user`) and only they edit them; each company reads a copy. [ADR-0054](adr/0054-roles-and-permissions.md), [ADR-0095](adr/0095-company-people-live-in-their-shard.md).

### member

A [user](#user) inside one company (miembro), kept in that company's shard (`core_member`): the membership's status (its source of truth), the company's own data about the person and a read-only copy of the person's data. It carries no role: roles come with each [access](#member-access). [ADR-0095](adr/0095-company-people-live-in-their-shard.md), [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### membership

The index row of a user in a company (índice), in `DB_GLOBAL` (`core_user_membership`): which companies a user can enter, with copies of the [member](#member)'s status and the user's main role for the company switcher. No name or email. [ADR-0095](adr/0095-company-people-live-in-their-shard.md).

### role

What a member may do in a company, given by an [access](#member-access) on a [unit](#unit): `owner`, `admin`, `member` or `viewer` among the system roles. [ADR-0054](adr/0054-roles-and-permissions.md), [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### unit

A node of the company's tree of sites, areas or groups, kept in the shard; the company has one root unit whose id is the company id. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### member access

A role given to a member on a unit (acceso), kept in the shard (`core_member_access`; in the code, `MemberAccess`); one per member and unit, and the owner holds it on the root unit. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### member permissions

All a [member](#member) may do in a company (permisos), adding up their accesses, each a [role](#role) on a [unit](#unit): what `can()` receives (`MemberPermissions`). Computed on each request and never stored. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### main role

A member's role on the root unit (rol principal), the one the company switcher shows; none when they hold no access there. Copied into the [membership](#membership) when an access on the root is given, changed or removed. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### leaving

The status of a membership and its member while the person is being removed from the company (saliendo): it lets them in nowhere from that instant, and they cannot be invited again until the cleanup ends. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### removed

A person whose removal finished (quitada): their accesses, their member and their membership are deleted, so a new invitation with the same email fits. Not a status: no row is left. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### main contact

The member the company is addressed through; data in `core_company_contact`, not a role, and it grants no permission. [ADR-0072](adr/0072-organization-units-and-scoped-roles.md).

### staff

The platform team, separate from company roles; it joins by invitation from a page of the backoffice and enters a company through "Enter as". **Three staff roles**, each one with everything the next can do:

- **Owner** (`owner`): only one per environment. It alone adds, changes and removes Administrators. Nobody removes, demotes or blocks it from the backoffice.
- **Administrator** (`admin`): the whole backoffice. Of the staff, it manages only Support.
- **Support** (`support`): companies, accounts, the system health and the support actions; never the staff page.

Three roles since 2027-01-01 (the person, ticket 335). [ADR-0088](adr/0088-backoffice-staff-joins-by-invitation-with-a-role.md), [ADR-0050](adr/0050-enter-as-staff-impersonation.md).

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

An `area:` label without a living spec that only filters the board: `platform` (code structure, infrastructure), `harness` (how we work: flow, agents, hooks, `pnpm go`), `content`, `backoffice`, `ganado` (the PRDs of the Ganado module, G1 to G7, and their tickets). GitHub: labels `area:platform`, `area:harness`, `area:content`, `area:backoffice`, `area:ganado`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### PRD

Temporary product document and parent of its tickets; closed when its outcome is met. GitHub: parent issue labelled `type:prd`; the PRD is its body. [ADR-0094](adr/0094-product-prds-and-order.md).

### hypothesis

Optional PRD statement: "we believe that [change] will make [users] [behavior]; we will know when [metric] reaches [threshold] in [period]". GitHub: section of the PRD issue body. [ADR-0094](adr/0094-product-prds-and-order.md).

### outcome review

Comment added when closing a PRD that had a hypothesis, with the result and the decision (continue, adjust or withdraw). GitHub: "Outcome review" comment on the PRD issue. [ADR-0094](adr/0094-product-prds-and-order.md).

### ticket

What fits in one branch and one PR, with one squash commit. Its intent is the issue body and its change spec is the living-spec diff. It ends when its merge works in staging. GitHub: issue (always a sub-issue of a PRD). [ADR-0094](adr/0094-product-prds-and-order.md), [ADR-0108](adr/0108-tickets-from-the-console.md).

### ticket size (S/M/L)

How big a ticket is, as a guide: it changes no step. GitHub: label `size:S`, `size:M` or `size:L`. [ADR-0108](adr/0108-tickets-from-the-console.md).

### refinement

Preparing a ticket until it is ready, in three stages: agree (Spanish: Acordar), contrast (Spanish: Contrastar) and clarify (Spanish: Aclarar). GitHub: at most one of the labels `refine:agree`, `refine:contrast` and `refine:clarify`. Whoever prepares the ticket sets and removes it with `pnpm issue edit`, whose `--label` replaces all the labels: repeat the ones that stay. With none of them and «Pendiente de refinar» at the start of its text, it has not been started; once ready, both the label and that phrase go. `pnpm go` skips a ticket by the phrase, never by the label. Spanish: refinamiento. [ADR-0108](adr/0108-tickets-from-the-console.md).

### queue

What was asked to `pnpm go`, and in what order: tickets, or the PRD they come from. It is kept in `.work/queue.md`, in the ticket folder and out of Git. Spanish: cola. [ADR-0108](adr/0108-tickets-from-the-console.md).

### plan

How a ticket will be done and its 3 to 8 steps, written before any code; `pnpm go` marks each when a commit says it (`Step: 2`), and adds its own three to the same count: internal review, PR and staging. They are shown in two groups, building (Spanish: Construcción) and delivery (Spanish: Entrega). GitHub: the ticket's comment, above the diary. [ADR-0108](adr/0108-tickets-from-the-console.md).

### diary

What was finished in a ticket, what was decided without the person (◆), what was found and fixed (✓ Corregido), what fails now (✗) and what only the person can unblock (■), with its times. GitHub: one comment of the ticket. Spanish: diario. [ADR-0108](adr/0108-tickets-from-the-console.md).

### notice

What tells the person that a ticket works in staging, with what to try and where, or that it has stopped, and why. One for each thing. GitHub: a new comment of the ticket that mentions them. Spanish: aviso. [ADR-0108](adr/0108-tickets-from-the-console.md).

### intervention

A time the person had to step in: a stop with ■, or a ticket started again after it stopped. The aim is zero. Spanish: intervención. [ADR-0108](adr/0108-tickets-from-the-console.md).

### living spec

`modules/_core/docs/<domain>.md`, or `<domain>/<topic>.md` when the domain is a folder: the current behaviour of a domain, always up to date. See [`modules/_core/docs/README.md`](../modules/_core/docs/README.md). [ADR-0094](adr/0094-product-prds-and-order.md).

### change spec

The diff of the living spec in the ticket's PR: what changed; frozen from its approval. GitHub: PR diff. [ADR-0094](adr/0094-product-prds-and-order.md).

### Último ticket / @id

Marks of the living spec, both optional: `Último ticket: #n`, a line under the rule, the last issue that changed it; `@id:<domain>-<issue>-<n>`, a Gherkin tag, the name of an example. GitHub: issue number `#n`. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### walking skeleton

The first slice of a PRD: the minimal happy path end to end. [ADR-0094](adr/0094-product-prds-and-order.md).

### learning

A 1-3 line entry in `docs/learnings.md`: when it applies, rule, why, link. [ADR-0092](adr/0092-ticket-cycle-branches-and-flow-by-size.md).

### ready ticket

One that says what changes, has examples of its rules, links its approved screen, has no open doubt and fits in one PR. GitHub: board column Ready. [ADR-0108](adr/0108-tickets-from-the-console.md).

## Delivery

### PR

Pull request: one ticket, squash-merged into `master`. GitHub: pull request. [ADR-0108](adr/0108-tickets-from-the-console.md).

### machine account

The GitHub user that opens the PRs of `pnpm go` and asks for their external review, and nothing else, since CodeRabbit ignores a bot; the App does everything else. Its token lives in `~/.workampo/agent-pr-token`. GitHub: user (Spanish: cuenta de máquina). [ADR-0108](adr/0108-tickets-from-the-console.md).

### CI

The automatic checks on every PR (`check`, `check-pr`, `e2e`, CodeQL). GitHub: GitHub Actions. [ADR-0108](adr/0108-tickets-from-the-console.md).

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
