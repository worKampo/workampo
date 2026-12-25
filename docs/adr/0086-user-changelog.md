---
status: accepted
date: 2026-12-25
related: [26, 92]
---

# ADR-0086: User changelog

## Context

Users need to know what changed, in customer language, without a separate release process. [ADR-0026](archive/0026-user-changelog.md) asked for one entry per visible change, in the same PR. Before launch there are no users ([ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md), point 7), so nobody reads those entries; at launch the first customers would find dozens of entries dated before they arrived, about things that for them always existed. This ADR consolidates ADR-0026 with that change (the person, 2026-12-08; this text approved with [ticket 326](https://github.com/worKampo/workampo/issues/326), «Sí, los dos», 2026-12-11).

## Decision

1. **While pre-launch mode lasts** ([ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md), point 7), tickets write no changelog entry. Help, the living spec and screenshots stay as they are. The technical history is the `git log` of `master`.
2. **Before launch, one entry** dated the launch day («worKampo ya está aquí»): what the MVP includes, by area (access, company and structure, team, your data and privacy), linking to each help guide, in the three languages. The exit ticket of pre-launch mode writes it, since it already goes over the whole product.
3. **From launch on**, one entry per visible change, with its date:
   - One markdown file per change in `apps/marketing/src/content/changelog/<date>-<slug>.md`; page `/docs/changelog` with an RSS feed.
   - In the same PR as the change (Document step), in customer language and linking to the guide. The orchestrator decides whether a change is visible; the person can correct it at moment 2.
   - It appears in production exactly when the feature ships ([ADR-0012](0012-workers-static-assets-no-pages.md)). If it ships switched off behind a flag, `draft: true` until it is activated.

## Consequences

- The Document step and the Definition of Done skip the changelog entry until launch; the launch entry joins the exit list of [ADR-0092](0092-ticket-cycle-branches-and-flow-by-size.md), point 7.
- **Deferred**: in-app notice of news.
- Before and after launch, the technical history is the `git log` of `master`.
- **Ruled out**: Changesets, GitHub Releases, semantic versioning.
