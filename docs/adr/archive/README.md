# Archive of superseded ADRs

The ADRs that a newer one replaces as a whole (`status: superseded by ADR-NNNN`), moved out of the [index](../README.md) so that reading a topic does not mean going through what no longer rules. Nothing is deleted: the number, the file name and the text stay, and the replacing ADR links back to them.

- **When an ADR comes here**: a consolidation (see "Consolidating" in the [index](../README.md)) marks the earlier ADRs `superseded by ADR-NNNN`, moves each file to this folder (`git mv`, so its history stays) and adds its row below; the links to it from living documents (`AGENTS.md`, `CLAUDE.md`, `.claude`, `docs/process`, `docs/procedures`, `docs/agents`, `docs/product`, the living specs, code and scripts) point to the consolidated ADR, with its number as the text, and no living document links this folder; the links from the historical text (other ADRs, their Updates) point here, keeping their text. The relative links inside the moved file are updated too: its links to the ADRs and docs that stay put gain a `../` (`(0030-test-designer.md)` becomes `(../0030-test-designer.md)`, `(../product/vision.md)` becomes `(../../product/vision.md)`). Changing a path in a link keeps the historical text as it was.
- **Header**: the same as in the index: frontmatter `status` (here always `superseded by ADR-NNNN`) and `date`, and the Status column of its row below starts with that status. `pnpm check` fails when an ADR here is not superseded, when a superseded ADR is outside this folder, or when the row is missing or disagrees (`scripts/docs/adr-header.mjs`).
- **Do not read these to decide anything**: the ADR named in the Status column holds what still rules.

| ADR | Title | Status |
|---|---|---|
| [ADR-0013](0013-ci-cd-with-github-actions.md) | CI/CD with GitHub Actions | superseded by ADR-0092 |
| [ADR-0020](0020-ticket-lifecycle.md) | Ticket lifecycle | superseded by ADR-0092 |
| [ADR-0023](0023-branching-and-deployment.md) | Branching and deployment | superseded by ADR-0092 |
| [ADR-0042](0042-traceability.md) | Traceability between pieces | superseded by ADR-0092 |
| [ADR-0052](0052-living-specs-only-and-flow-by-size.md) | Only living specs in `master`, and flow by size | superseded by ADR-0092 |
| [ADR-0067](0067-ticket-branches-not-linked.md) | Ticket branches are not linked to the issue | superseded by ADR-0092 |
| [ADR-0068](0068-close-tickets-without-a-release.md) | Close tickets whose merge deploys no Worker | superseded by ADR-0092 |
| [ADR-0083](0083-pre-launch-mode.md) | Pre-launch mode until the first real users | superseded by ADR-0092 |
| [ADR-0084](0084-ui-design-approval-in-every-ticket.md) | Every ticket that touches the UI gets a mockup and the person's approval | superseded by ADR-0092 |
