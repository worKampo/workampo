# Architecture decision records

Every architectural and process decision of worKampo, one file per decision ([MADR](https://adr.github.io/madr/) format, in English).

- **Numbering**: `ADR-NNNN` keeps the number of the former decision `DNN`. Older text, labels and comments that cite `D53` mean ADR-0053, now consolidated in [ADR-0098](0098-code-conventions-and-api.md) (the original is in the [archive](archive/0053-code-conventions.md)).
- **Header**: frontmatter `status`, `date`, `related: [N, …]` and, when the decision is about one module, `module: <id>`; without `module:` it is about the platform or the core. `status` is one of `proposed`, `accepted` or `superseded by ADR-NNNN`, `date` is `YYYY-MM-DD`, and the Status column of the ADR's row below starts with the same `status`; `pnpm check` fails otherwise (`scripts/docs/check-docs/check-docs.mjs`). Every module shares this one list and its numbering, so cross-references keep working (the person, 2026-12-02).
- **Index by module**: ADRs without `module:` stay in the topic sections below; a module's ADRs go in a `## Module <id>` section after them, created with its first ADR (the person, 2026-12-02).
- **Gaps**: 0046, 0055 and 0061 were deferred proposals and live as [notes](#notes).
- **Changing a decision**: a new ADR that supersedes the old one (`status: superseded by ADR-NNNN`). Accepted ADRs are not rewritten. When the new ADR replaces only some points, the old one stays `accepted`, its index row says "partly replaced by ADR-NNNN" and a dated Update in it names the points (decided by the person on 2026-11-24).
- **Consolidating** (the person, 2026-12-10; ticket 399; changed 2026-12-15, ticket 496, [ADR-0102](0102-no-customers-mode-and-fewer-stops.md)): an ADR is consolidated when its topic becomes confusing to read, as one more direct change (the person, 2026-12-19; [direct path](../process/cycle.md#direct-path)), not in a ticket of its own; counting its Updates or a partial replacement no longer forces it, and the next ticket that touches it is not forced to do it. Consolidating means: a new ADR holds everything still in force on the topic (`accepted`, with the earlier ones in its `related`), and the earlier ones become `superseded by ADR-NNNN` and move to the [archive](archive/README.md), keeping their number. **Links** (the person, 2026-12-11; ticket 400): what is alive points to the new ADR (`AGENTS.md`, `CLAUDE.md`, `.claude`, `docs/process`, `docs/procedures`, `docs/agents`, `docs/product`, the living specs, code comments, script messages and the "Read:" ranges of `pnpm work start`), with its number as the link text; what is historical (the text of other ADRs, their Updates and the archived ADRs) points to the archive and keeps its text. No living document links an ADR in `archive/`. Accepted ADRs are still not rewritten.
- **Approval in the conversation** (the person, 2026-12-19): an ADR still changes only with the person's approval and in one of the forms above or below. Their «yes» in the conversation is that approval: the agent quotes it in the ADR and in the PR («the person, YYYY-MM-DD»), and the change goes in the same branch as what depends on it, with no stop to review its text ([cycle](../process/cycle.md#sessions-and-folders)). An ADR born inside a feature ticket goes in its PR, and the session stops only if the person had not seen that decision.
- **Small adjustments** (a file moves, a pending check is resolved, a detail is decided within the decision): a dated note in an `## Updates` section of the ADR, approved by the person. If the adjustment reverses or replaces what the ADR decided, it is a new ADR instead (decided by the person on 2026-11-18).
- **Product vision, language policy, global non-functional requirements and roadmap**: [vision](../product/vision.md).

## Product and scope

| ADR | Title | Status |
|---|---|---|
| [ADR-0002](0002-v1-scope-web-and-d1.md) | Scope of v1: web + D1 | accepted |
| [ADR-0003](0003-documentation-in-the-repo.md) | Documentation in the repo | accepted |
| [ADR-0097](0097-modules-code-and-seams.md) | One product with modules: their code, public gates and seams | accepted |

## Tenancy, routing and session

| ADR | Title | Status |
|---|---|---|
| [ADR-0004](0004-landings-rendered-in-the-worker.md) | Landings rendered in the Worker | accepted |
| [ADR-0005](0005-dual-resolve-tenant.md) | Dual `resolveTenant()` by configuration | accepted |
| [ADR-0006](0006-same-origin-route-map.md) | Route map on the same origin | accepted |
| [ADR-0007](0007-central-login.md) | Central login | accepted |
| [ADR-0008](0008-own-session-in-d1-host-only-cookie.md) | Own session in D1, host-only cookie | accepted |
| [ADR-0009](0009-catalog-flags-and-sessions-in-d1.md) | Catalog, flags and sessions only in D1 | accepted |
| [ADR-0010](0010-shard-1-from-v1.md) | `DB_SHARD_1` from v1 | accepted |
| [ADR-0095](0095-company-people-live-in-their-shard.md) | A company's people live in its shard; `DB_GLOBAL` keeps the person and an index | accepted |
| [ADR-0100](0100-identity-and-data-residency.md) | Identity and data residency | accepted (our own login before the first business module replaced by ADR-0094) |

## Infrastructure and environments

| ADR | Title | Status |
|---|---|---|
| [ADR-0011](0011-environments-without-extra-domain-cost.md) | Environments without extra domain cost | accepted |
| [ADR-0012](0012-workers-static-assets-no-pages.md) | Workers + Static Assets, no Pages | accepted |
| [ADR-0014](0014-buying-a-domain-is-a-config-change.md) | Buying a domain = changing configuration | accepted |

## Development platform

| ADR | Title | Status |
|---|---|---|
| [ADR-0015](0015-agent-context-multi-tool.md) | Agent context, multi-tool | accepted |
| [ADR-0016](0016-procedure-harness.md) | Procedure harness | accepted |
| [ADR-0017](0017-verifiable-harness.md) | Verifiable harness | accepted |
| [ADR-0018](0018-turborepo-and-generators.md) | Turborepo and generators | accepted |
| [ADR-0019](0019-typed-contract-with-hono-rpc.md) | Typed contract with Hono RPC | accepted |

## Product and process

| ADR | Title | Status |
|---|---|---|
| [ADR-0094](0094-product-prds-and-order.md) | Product documents, PRDs, tickets and their order | accepted |
| [ADR-0093](0093-agents-and-harness.md) | Agents, sessions and the harness | accepted (partly replaced by ADR-0102) |
| [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md) | The ticket cycle, branches and flow by size | accepted (partly replaced by ADR-0102) |
| [ADR-0102](0102-no-customers-mode-and-fewer-stops.md) | No-customers mode, several PRs per ticket and fewer stops | accepted |
| [ADR-0025](0025-user-help-with-starlight.md) | User help with Starlight | accepted |
| [ADR-0086](0086-user-changelog.md) | User changelog | accepted |
| [ADR-0027](0027-legal-and-data-protection.md) | Legal and data protection | accepted |
| [ADR-0028](0028-images-in-documentation.md) | Images in documentation | accepted |
| [ADR-0029](0029-testing-strategy.md) | Testing strategy | accepted (partly replaced by ADR-0076) |
| [ADR-0033](0033-expand-contract-migrations.md) | Expand/contract migrations | accepted |
| [ADR-0036](0036-language-and-glossary.md) | Language and glossary | accepted |
| [ADR-0038](0038-product-analytics.md) | Product analytics | accepted |
| [ADR-0039](0039-operations-and-incidents.md) | Operations and incidents | accepted |
| [ADR-0040](0040-process-metrics-and-monthly-review.md) | Process metrics and monthly review | accepted (provider check added 2026-12-09) |
| [ADR-0101](0101-public-repo.md) | Public repo | accepted |
| [ADR-0044](0044-migrations-reference-data-seeds-and-backfills.md) | Migrations, reference data, seeds and backfills | accepted (partly replaced by ADR-0074) |
| [ADR-0045](0045-project-profile.md) | Project profile (`project.yaml`) | accepted |

## Product capabilities and conventions

| ADR | Title | Status |
|---|---|---|
| [ADR-0047](0047-i18n-from-the-start.md) | Internationalization from the start | accepted |
| [ADR-0048](0048-separate-backoffice-worker-and-account-limits.md) | Backoffice as a separate Worker and Cloudflare account limits | accepted |
| [ADR-0049](0049-platform-content.md) | Platform content: mixed model | accepted |
| [ADR-0050](0050-enter-as-staff-impersonation.md) | "Enter as" (staff impersonation) | accepted |
| [ADR-0051](0051-stripe-checkout-and-customer-portal.md) | Billing with Stripe Checkout and Customer Portal | accepted |
| [ADR-0098](0098-code-conventions-and-api.md) | Code conventions and the API | accepted |
| [ADR-0106](0106-one-folder-per-piece.md) | One folder per piece, checked by `pnpm check`, and mechanical moves | accepted |
| [ADR-0054](0054-roles-and-permissions.md) | Roles and permissions | accepted (roles in code only, one role per member for the whole company and the three-role matrix superseded by ADR-0072; the Staff point partly replaced by ADR-0088) |
| [ADR-0088](0088-backoffice-staff-joins-by-invitation-with-a-role.md) | The backoffice staff joins by invitation, with a role | accepted (replaces the Staff point of ADR-0054) |

## Delivery, tooling and data

| ADR | Title | Status |
|---|---|---|
| [ADR-0056](0056-async-work.md) | Async work | accepted |
| [ADR-0096](0096-queues.md) | Queues | accepted |
| [ADR-0057](0057-ready-for-a-mobile-app.md) | Ready for a mobile app | accepted |
| [ADR-0058](0058-agent-and-repo-tooling.md) | Agent and repo tooling | accepted |
| [ADR-0059](0059-web-client-version.md) | Web client version | accepted |
| [ADR-0060](0060-deploy-affected-workers-only.md) | Deploy affected Workers only | accepted |
| [ADR-0062](0062-files.md) | Files: R2, images and PDFs | accepted |
| [ADR-0064](0064-local-secrets.md) | Local secrets | accepted |

## Cost and design

| ADR | Title | Status |
|---|---|---|
| [ADR-0065](0065-zero-spend-and-free-tier-limits.md) | Zero spend and free-tier limits | accepted (signs to reconsider a provider added 2026-12-09) |
| [ADR-0069](0069-board-app-in-ci.md) | A board-only GitHub App moves cards from CI | accepted |
| [ADR-0072](0072-organization-units-and-scoped-roles.md) | Organization units in a tree and roles scoped to a branch | accepted (partly replaced by ADR-0089: a module's permissions are declared by the module, 2026-12-10) |
| [ADR-0073](0073-frontend-stack-and-rate-limiting.md) | Frontend stack of the SPA and rate limiting on D1 | accepted |
| [ADR-0074](0074-seeds-in-sql.md) | Seeds in SQL | accepted (replaces ADR-0044's seed format) |
| [ADR-0076](0076-test-placement-after-the-reorganisation.md) | Where tests live after the reorganisation | accepted (replaces test placement in ADR-0029 and pre-acceptance commits in ADR-0030; E2E placement partly replaced by ADR-0079, 2026-12-09) |
| [ADR-0077](0077-database-engines-behind-the-repos.md) | Database engines behind the repos | accepted |
| [ADR-0104](0104-how-editing-saves.md) | How editing saves: field by field, the save bar only to create or for a group, an image from its avatar, and risky actions as one line | accepted |
| [ADR-0105](0105-visual-language.md) | Visual language: neutral chrome and ink accent, colour with a meaning, measures, fields, buttons, themes and marketing pages | accepted (consolidates ADR-0066, ADR-0070, ADR-0085 and ADR-0103; partly replaced by ADR-0087) |
| [ADR-0087](0087-theme-and-type-of-workampos-web.md) | Theme and type of worKampo's web: the landing always dark with a look of its own, the other pages with the app's | accepted (replaces in part points 1, 6 and 7 of ADR-0105; partly replaced by ADR-0107) |
| [ADR-0107](0107-landing-motion-by-time.md) | Two movements of the landing run by time: the ear tags' swing and the cursor's blink, started by a script | accepted (replaces in part point 4 of ADR-0087) |

## Archive

The superseded ADRs, out of the lists above: [docs/adr/archive/](archive/README.md). Each keeps its number, its file and its links, and `pnpm check` validates its header and its row there as it does for the rest.

## Notes

Deferred proposals and reference material; not decisions.

- [Documentation tooling](../notes/docs-tooling.md)
- [Global templates copied to each company](../notes/global-templates.md)
- [Known failures of the deferred pieces](../notes/known-failures-of-deferred-pieces.md)
- [Local harness panel](../notes/local-harness-panel.md)
- [Working on multiple machines](../notes/multiple-machines.md)
- [Reusable from the previous project](../notes/reuse-from-previous-project.md)
- [Verification (2026-11-09 and 2026-11-10, official documentation)](../notes/verification-2026-11.md)
- [Bootstrap: name and accounts](../process/bootstrap.md) (Spanish)
