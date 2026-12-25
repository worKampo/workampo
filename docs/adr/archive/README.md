# Archive of superseded ADRs

The ADRs that a newer one replaces as a whole (`status: superseded by ADR-NNNN`), moved out of the [index](../README.md) so that reading a topic does not mean going through what no longer rules. Nothing is deleted: the number, the file name and the text stay, and the replacing ADR links back to them.

- **When an ADR comes here**: a consolidation (see "Consolidating" in the [index](../README.md)) marks the earlier ADRs `superseded by ADR-NNNN`, moves each file to this folder (`git mv`, so its history stays) and adds its row below; the links to it from living documents (`AGENTS.md`, `CLAUDE.md`, `.claude`, `docs/process`, `docs/procedures`, `docs/agents`, `docs/product`, the living specs, code and scripts) point to the consolidated ADR, with its number as the text, and no living document links this folder; the links from the historical text (other ADRs, their Updates) point here, keeping their text. The relative links inside the moved file are updated too: its links to the ADRs and docs that stay put gain a `../` (`(0030-test-designer.md)` becomes `(../0030-test-designer.md)`, `(../product/vision.md)` becomes `(../../product/vision.md)`). Changing a path in a link keeps the historical text as it was.
- **Header**: the same as in the index: frontmatter `status` (here always `superseded by ADR-NNNN`) and `date`, and the Status column of its row below starts with that status. `pnpm check` fails when an ADR here is not superseded, when a superseded ADR is outside this folder, or when the row is missing or disagrees (`scripts/docs/check-docs/check-docs.adr-header.mjs`).
- **Do not read these to decide anything**: the ADR named in the Status column holds what still rules.

| ADR | Title | Status |
|---|---|---|
| [ADR-0001](0001-generic-saas-base.md) | Product: generic SaaS base | superseded by ADR-0097 |
| [ADR-0013](0013-ci-cd-with-github-actions.md) | CI/CD with GitHub Actions | superseded by ADR-0092 |
| [ADR-0020](0020-ticket-lifecycle.md) | Ticket lifecycle | superseded by ADR-0092 |
| [ADR-0021](0021-orchestrator-and-subagents.md) | Orchestrator and subagents | superseded by ADR-0093 |
| [ADR-0022](0022-model-and-effort-by-complexity.md) | Model and effort by complexity | superseded by ADR-0093 |
| [ADR-0023](0023-branching-and-deployment.md) | Branching and deployment | superseded by ADR-0092 |
| [ADR-0024](0024-vision-domains-prds-and-tickets.md) | Vision, domains, PRDs and tickets | superseded by ADR-0094 |
| [ADR-0026](0026-user-changelog.md) | User changelog | superseded by ADR-0086 |
| [ADR-0030](0030-test-designer.md) | Test designer | superseded by ADR-0093 |
| [ADR-0031](0031-ui-ux-designer.md) | UI/UX designer: interface, accessibility and SEO | superseded by ADR-0093 |
| [ADR-0032](0032-security-reviewer.md) | Security reviewer | superseded by ADR-0093 |
| [ADR-0034](0034-prds-slicing-and-ticket-format.md) | PRDs, slicing and ticket format | superseded by ADR-0094 |
| [ADR-0035](0035-technical-work-and-bootstrap-prd.md) | Technical work and bootstrap PRD | superseded by ADR-0094 |
| [ADR-0037](0037-roadmap-board-and-wip-limit.md) | Roadmap, board and work-in-progress limit | superseded by ADR-0094 |
| [ADR-0041](0041-agent-boundaries.md) | Agent boundaries | superseded by ADR-0093 |
| [ADR-0042](0042-traceability.md) | Traceability between pieces | superseded by ADR-0092 |
| [ADR-0043](0043-public-repo.md) | Public repo | superseded by ADR-0101 |
| [ADR-0052](0052-living-specs-only-and-flow-by-size.md) | Only living specs in `master`, and flow by size | superseded by ADR-0092 |
| [ADR-0053](0053-code-conventions.md) | Code conventions | superseded by ADR-0098 |
| [ADR-0063](0063-eu-data-residency.md) | EU data residency | superseded by ADR-0100 |
| [ADR-0066](0066-design-system.md) | Design system: neutral chrome, ink accent, IBM Plex Sans | superseded by ADR-0105 |
| [ADR-0067](0067-ticket-branches-not-linked.md) | Ticket branches are not linked to the issue | superseded by ADR-0092 |
| [ADR-0068](0068-close-tickets-without-a-release.md) | Close tickets whose merge deploys no Worker | superseded by ADR-0092 |
| [ADR-0070](0070-colour-commercial-emphasis-and-marketing.md) | Colour for business moments and free rein on marketing pages | superseded by ADR-0105 |
| [ADR-0071](0071-identity-providers.md) | Identity providers as plug-ins; WorkOS for the MVP, our own login ready to plug in | superseded by ADR-0100 |
| [ADR-0075](0075-api-entry-logic-and-data.md) | API layout with entry, logic and data apart | superseded by ADR-0098 |
| [ADR-0078](0078-api-urls-contracts-and-behaviour.md) | API URLs, contracts and behaviour | superseded by ADR-0098 |
| [ADR-0079](0079-modules.md) | One product with modules | superseded by ADR-0097 |
| [ADR-0080](0080-agent-harness.md) | Agent harness: three typed subagents, repo skills and the acceptance hook for all | superseded by ADR-0093 |
| [ADR-0081](0081-coordinator-and-ticket-folder.md) | Coordinator session, one clean context per ticket, the ticket folder and logical folder names | superseded by ADR-0093 |
| [ADR-0082](0082-less-context-per-ticket.md) | Less context per ticket: delegated Build, a session per phase, the orchestrator's level by size and `pnpm work` always as the App | superseded by ADR-0093 |
| [ADR-0083](0083-pre-launch-mode.md) | Pre-launch mode until the first real users | superseded by ADR-0092 |
| [ADR-0084](0084-ui-design-approval-in-every-ticket.md) | Every ticket that touches the UI gets a mockup and the person's approval | superseded by ADR-0092 |
| [ADR-0085](0085-smaller-radii-and-softer-fields.md) | Smaller radii, soft text fields with a bottom line, blue for work in progress and the new-version notice as a toast | superseded by ADR-0105 |
| [ADR-0089](0089-module-seams.md) | The seams of a business module over the core | superseded by ADR-0097 |
| [ADR-0090](0090-server-platform-package-and-shared-repos.md) | The server platform in `packages/server` and the shared repos in `_shared/_repo/` | superseded by ADR-0098 |
| [ADR-0091](0091-every-issue-has-a-parent-prd-and-prds-are-ordered.md) | Every issue has a parent PRD, and PRDs are done in order | superseded by ADR-0094 |
| [ADR-0099](0099-mvp-phases-own-login-email-and-public-module-code.md) | The MVP in two phases, our own login before the pilot, email with Brevo and public business-module code | superseded by ADR-0100 (the stages went to ADR-0094 and the public module code to ADR-0101) |
| [ADR-0103](0103-fields-as-a-ring-and-a-fill-that-alternates.md) | Fields as a ring around the whole field, with a fill that alternates | superseded by ADR-0105 |
