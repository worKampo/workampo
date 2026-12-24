# Procedure: slice a PRD

Slice the vision into PRDs (roadmap) and an approved PRD into tickets, in a debate with the person. The orchestrator runs it at `max` ([routing](../agents/routing.md)). Rules: [ADR-0094](../adr/0094-product-prds-and-order.md); who does it: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

- PRD cycle, step P2 Slice, before any ticket exists.
- Again when a ticket's test list turns out long: cut it finer.
- Again when a new issue has no PRD it fits: look for its PRD before creating it ([ADR-0094](../adr/0094-product-prds-and-order.md)); if none fits, slice a new one with this procedure. There are no standalone issues.
- Not in tickets born after their PRD's slicing: those are sized in [refinement](refinement.md).
- Not when a ticket's PR would pass 100 reviewable files: the ticket stays whole and is delivered in [several PRs](../process/cycle.md#several-prs-per-ticket) ([ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)).

## Reads

- The approved PRD (issue body), the [vision](../product/vision.md), the living specs of the touched domains ([domains](../../modules/_core/docs/README.md)), [learnings](../learnings.md).
- In later rounds, the person's objections.

## Produces

A ticket map in the PRD issue. Per ticket:

- Capability, value, dependencies, order.
- Size S/M/L with a one-line reason ([classification](../process/cycle.md#flow-by-size)). In the [no-customers mode](../process/cycle.md#no-customers-mode) the agent sets it, with the mode's classification (L only for a change to a critical rule or a migration that deletes, renames or transforms data; a feature with its table and its endpoint is M): the person's approval of the map does not wait on a size confirmation, and the person changes a size only if they disagree ([refinement](refinement.md#the-size-in-the-no-customers-mode)).
- Intent and final numbered Gherkin examples (E1, E2…).

Once the person approves the map, create each ticket in the map's order with `pnpm work issue create --parent <prd> --after <m>` (`--first` for the first), `m` being the ticket before it, and with its ["Refinement" comment](refinement.md#refinement-comment), so `pnpm work start` can check its age and its order ([work](work.md#start)).

Walking skeleton first; then slices by flow step, data variation, role or operation, ordered by value and risk. The order of the tickets is the order of the PRD's sub-issues in GitHub, and no ticket depends on one that comes after it.

Size and pieces (the person, 2026-12-20, note 585: «ojala que cada ticket no pase de medio dia / imagino una funcionalidad con pagina tabla drawer y otras cosas / un ticket seria pagina + tabla sin drawer / otro ticket solo drawer con todo lo que toca / y un 3ro con otros detalles adicionales / cada ticket crea lo que necesite de todas las capas»; [ADR-0094](../adr/0094-product-prds-and-order.md)):

- **Half a day at most**: a ticket is built in half a day at most; if it does not fit, cut it finer. The PR size no longer bounds a ticket (a big one is cut at the end of a layer, [several PRs](../process/cycle.md#several-prs-per-ticket)); the session does: a session of many hours fills its context, is compacted and loses detail.
- **Cut by the pieces of the feature**: for a feature with a page, a table, a drawer and more, first the page and the table; then the drawer with everything it touches; last the extra details (filters, sorting, export). Each ticket builds what it needs of every layer (contract, rules, data, server, client, design pieces, screen) and gives something visible.
- **States go with their piece**: empty, loading, error, no permission and the errors on saving go in the ticket of that piece, not in the one of the details.
- **The PRD is clear before slicing**: flows, edge cases and what enters the MVP, with the doubts resolved (the person: «darle todas las vueltas antes del slicing para que este todo bien claro»). While one stays open, slicing waits. A distant PRD is sliced close to its implementation, when its details are clear.

The last ticket of a PRD with screens, of the product or of the backoffice, is its **help draft** (the person, 2026-12-22, note 631: «eso de borrador de ayuda lo puedes poner al final de cada prd», «ok el ticket solo hace borrador, al final se pule si hace falta y se completa»): `Borrador de ayuda: <PRD>`, `size:S`, `type:chore`, `owner:product`. It may exist from the PRD's creation; the slicing adds it only if it is missing. The product session writes it in the `prototype` while the PRD's last code ticket is in review, with no coder session, branch or PR, and closes it with `pnpm work close` ([who does a ticket](work.md#who-does-a-ticket)). What becomes of the drafts: [document](document.md#help-drafts).

## Technical PRD

A technical PRD (`area:platform` for code structure and the launch, `area:harness` for how we work) has a short P1: problem, scope and order, with no user examples or prototype. Its P2 is the list of its tickets in order, each a chore or a product ticket that fits it, with size and "Done when". A technical PRD is created with the label `lane:technical`, which puts it in the technical lane: its own order and one ticket in progress beside the product lane ([work](work.md#lanes)); without it, it is in the product lane. The permanent PRDs, "Mantenimiento" and "Diferido técnico", have no P1 beyond their purpose and no order ([ADR-0094](../adr/0094-product-prds-and-order.md)).

## One PRD ahead

Slice PRDs one at a time, in the order of the chain. By the moment the implementation enters a PRD, the next one in the chain has its P1 and P2 done and its tickets in Ready; only then start slicing the one after it.

## Never

- Slice horizontally (one layer per ticket), map PRD requirements one to one to tickets, or use the user-story format.
- Propose a `chore` without saying why no vertical slice is possible.
