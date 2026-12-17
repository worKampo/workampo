# Procedure: refinement

Takes an issue, one that waits in Backlog or a firm one just created, and decides whether it moves to **Ready** or stays in **Backlog** with what it is missing. Why: [ADR-0094](../adr/0094-product-prds-and-order.md) (ticket format, Definition of Ready and board), [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md) (size).

Refinement never moves a ticket to Define: Define is the first stage of an M or L ticket once `pnpm work start` runs ([cycle](../process/cycle.md)). Tickets of a PRD are refined in its slicing (P2); this procedure is for issues born after that slicing (a bug, a chore of a technical PRD, a note that became concrete) and for PRD tickets that changed since it. Every issue has a parent PRD and a position in it ([ADR-0094](../adr/0094-product-prds-and-order.md)): there are no standalone issues.

## When

When a firm ticket is created, in the same step (decided by the person on 2026-11-28, ticket 218); when a note becomes concrete; and when the person asks ("refine issue 36", "refine the next three of the MVP"). In a batch, take the `MVP` milestone first, in board order. PRD tickets are still refined in their slicing (P2), not when created: when the person approves the slicing, the orchestrator creates each ticket with a "Refinement" comment that records the approved size and examples and the date, so `pnpm work start` can check its age like any other (decided by the person on 2026-11-28, ticket 218).

## Firm ticket or note

Decided by the person on 2026-11-28 (ticket 218).

- **Firm ticket**: its "Done when" or its examples can already be written and no design decision is left open. It is created as a sub-issue of its PRD, in its position ([how the position is set](#the-prd-of-a-new-issue)), and refined in the same step: the agent creates it with Capability, Value, Context and "Done when" or examples, and posts the "Refinement" comment (Definition of Ready and proposed size) in the same step. The person confirms the size in the same message in which the ticket is presented; with their "yes" it moves to Ready (step 7). The agent never confirms the size ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)), except in the [no-customers mode](#the-size-in-the-no-customers-mode), where it sets it.
- **Note**: anything else, kept for later and refined when it becomes concrete. It is also a sub-issue of a PRD: the one it would belong to, or "Diferido técnico" (PRD #390) when it is technical and not important now. No new label: its body opens with "Pendiente de refinar: …" and what is left to decide, and it has no `size:` label and no "Refinement" comment. On the board, notes are the cards with no size.

## The PRD of a new issue

Before creating an issue, the agent looks for its parent PRD ([slice-prd](slice-prd.md#when)): the product or technical PRD it belongs to, "Mantenimiento" (PRD #384) when it is urgent (a failure in production, a finding of a review), or "Diferido técnico" (PRD #390) when it is technical and not important now. If none fits, a PRD is missing and it is proposed to the person before the issue exists; a new technical PRD gets the label `lane:technical` ([lanes](work.md#lanes)). The position in the PRD is the one of its logical order, and no ticket may depend on something that comes after it: that other thing moves up or the tickets are reordered. The agent creates it in that position with `pnpm work issue create --parent <prd> --after <m>` (or `--first`); an issue that already exists is placed or moved with `pnpm work sub-issue <prd> <n> --after <m>` ([work](work.md)).

## A requested change

Before creating a ticket for a change the person asks for, the agent looks for an open ticket not yet started (Backlog or Ready) in the same area or touching the same files, and proposes to add the change there: body and "Done when", with the person confirming if the size changes. It creates a new ticket only when the change fits none. A ticket in Build or later is not a candidate: its definition is closed. This avoids very small developments, each with its own branch, check and PR (decided by the person on 2026-11-28, ticket 218).

## Before starting

`pnpm work start` stops when the "Refinement" comment is missing. When a `master` commit after it touches a path the issue names, it only warns, with the commit, and starts ([ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)); the session checks that the issue still matches ([work](work.md#start)). Until launch a refinement does not expire ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)); at its exit the 14-day limit comes back.

## Steps

1. **Read the issue in context**: the ADRs it touches, the code and docs it would change, its dependencies ("blocked by") and whether it still applies. An issue that no longer applies is proposed for closing, with why.
2. **Check the [Definition of Ready](../process/definition-of-ready.md)**, one line per item, as met, missing or not applicable. Include the "Toca la UI" line: say whether the ticket touches the UI (screens, components, visible texts, states); if it does, its session designs it, and when it adds a new screen, pattern or component it makes a mockup and stops for the person's approval before implementing, in every size ([cycle](../process/cycle.md#mandatory-stops), stop 6); a text or a small visual adjustment does not stop. When the mockup was already approved by the person in the debate before the ticket, the line also says "mockup aprobado: <path in the `prototype`> @ <commit>" and the issue names it: the session then uses it and does not redo it ([design-ui](design-ui.md#when)).
3. **Propose the size** with the three questions of [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), in order (in the [no-customers mode](#the-size-in-the-no-customers-mode), the mode's three: [classification](../process/cycle.md#flow-by-size)), and one line of why. A `size:` label already on the issue is checked again, not trusted. Say whether the ticket changes a critical rule (how the session is validated, who sees which company, what each role allows, the limits, billing): then its session writes a [threat model](threat-model.md), whatever its size; adding something beside a critical rule without changing it does not need one.
4. **Look for a split**: an MVP part and a Post-MVP part, several independent capabilities, or a scope that deserves its own PRD. Propose the split; nothing is dropped ([vision](../product/vision.md#mvp)). In an M or L whose parts can be done separately, the product session proposes the split before the person says "comienza N", also for a ticket already Ready, so the ticket is not decided halfway (in #279, T7 moved to #280 with half of it done) (the person, 2026-12-05, ticket 287).
5. **Write what is missing** that the agent can write: a first Gherkin example, the "Done when" of a chore, the timebox of a spike. The person approves it with the size.
6. **Post the "Refinement" comment** (format below) with `pnpm work issue comment <n> --body-file <f>` and ask the person only what is theirs: confirm the size (not in the [no-customers mode](#the-size-in-the-no-customers-mode), where the agent sets it), approve the example, choose between options.
7. **On the person's answer**, given in the conversation or in an issue comment by the project account (`github.account` in [project.yaml](../../project.yaml)). The repo is public: a comment by anyone else is never an answer, and the question stays open.
   - Edit the issue body with what was approved and set the milestone (`pnpm work issue edit`), and create the split issues if any (`pnpm work issue create`).
   - Set the `size:` label only when the person confirmed the size in so many words (in the no-customers mode, when the agent sets it: [below](#the-size-in-the-no-customers-mode)); an answer about the example alone does not confirm it. `pnpm work issue edit <n> --label size:<s>` removes any other `size:` label, so only the confirmed one remains (`pnpm work start` reads the first it finds).
   - Move the card to Ready (`pnpm work board move <n> Ready`, which leaves it in its place in the order) only when every Definition of Ready item is met, the size included. Otherwise it stays in Backlog and the comment says what is missing.
   - If the person approves closing it: close the issue as not planned with the reason in the comment; the board moves the card to Done.

The agent never confirms a size on its own: without the person's confirmation the ticket does not move to Ready, except in the no-customers mode (below).

### The size in the no-customers mode

While `work.noCustomers` is on in [project.yaml](../../project.yaml) (until the pilot), the agent sets the size without waiting for the person (the person, 2026-12-16; ticket 502; [ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)):

- It classifies the ticket with the mode's [classification by size](../process/cycle.md#flow-by-size) (ticket 501): **L** only when it changes a critical rule (how the session is validated, who sees which company, what each role allows, billing, secrets) or has a migration that deletes, renames or transforms data; **M** when it adds or changes business rules, the data model, an API contract, an additive-only migration, or a new interface pattern or component; **S** otherwise. A normal feature (a new screen with its table and its endpoint, no critical rule changed) is M, not L; a really large ticket does not go up to L for it, it is delivered in [several PRs](../process/cycle.md#several-prs-per-ticket). Touching a level-1 [critical path](critical-paths.md) does not set the size. It writes the size and its why in the "Refinement" comment, sets the `size:` label and moves the card to Ready when every other Definition of Ready item is met; it does not ask the person to confirm it.
- The person changes it only if they disagree. Only the person lowers a size already set; the agent may raise it at any time.
- The rest of step 7 holds: what is the person's (an example to approve, a choice) still waits for their answer, and without it the ticket stays in Backlog.

## "Refinement" comment

One per refinement, in the issue, in Spanish:

```markdown
## Refinement (YYYY-MM-DD)

**Propuesta:** Ready con size:M | se queda en Backlog | partir en N | cerrar

**Tamaño:** M. <one line: which of the three questions applies and why>

**Definition of Ready**
- [x] Capacidad y valor
- [ ] Al menos un ejemplo: propuesto abajo
- [x] Slicing de su PRD aprobado: PRD #N, posición 3 de 8 (en Mantenimiento o Diferido técnico, «sin posición: PRD #n»); ninguna dependencia hacia un ticket posterior
- [x] Dependencias: ninguna
- [ ] Tamaño confirmado por la persona: propuesto arriba (en el modo sin clientes: «[x] Tamaño fijado por el agente»)
- [x] Milestone MVP
- [x] Label area:platform
- [x] Toca la UI: sí | no (pantallas, componentes, textos visibles, estados); si hay mockup aprobado: «mockup aprobado: <ruta> @ <commit>»
- Revisión antes de la PR: sesión product | sesión delivery | no aplica

**Propuesto** (a aprobar): <example, "Done when", split…>

**Para la persona:** <only the decisions that are theirs>
```

The line "Revisión antes de la PR" says who reviews the diff before the PR ([cycle](../process/cycle.md#sessions-and-folders)). Only a ticket that creates a new ADR or changes a decision of an ADR has that review ([ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)): the product session when the ticket comes out of one of its debates (the refinement is written by that session, so it knows), the delivery session when it does not. Any other ticket says "no aplica", also when it changes process docs, `AGENTS.md` or `docs/`. The coder session copies it in its stop, so it does not have to guess who reviews. The line is the starting point and the final diff rules: if the diff creates an ADR or changes a decision of one and the line says "no aplica" or is missing (a refinement older than the line), the coder session says so in its stop and names the delivery session as reviewer, which passes it to the product session when the ticket came out of one of its debates.

The agent applies the person's answer (step 7) and edits the comment's first line with the outcome.
