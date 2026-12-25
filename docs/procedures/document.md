# Procedure: document

Document step (7): everything besides code that must ship in the same PR as the code. The orchestrator runs it; why: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

Any size, when the change is visible ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)). The living-spec coverage check runs in every M and L ticket.

## Reads

The approved examples, the diff, the living-spec diff, the UI section and its approved screenshots.

## Produces

- **Living-spec coverage**: every changed behaviour is in the living-spec diff. A gap is a finding for the [test designer](../agents/test-designer.md), not filled here.
- **Help** ([ADR-0025](../adr/0025-user-help-with-starlight.md)) in customer language. Skip until the app that hosts it exists, and say so.
- **Changelog entry** ([ADR-0086](../adr/0086-user-changelog.md)): none until launch; from launch on, one per visible change, in customer language. The launch entry is written by the exit ticket of pre-launch mode.
- **Screenshots** ([ADR-0028](../adr/0028-images-in-documentation.md)). Skip until `pnpm docs:screenshots` exists, and say so.

## Help drafts

Each PRD with screens ends with a draft of its help in Spanish, in the `prototype` (note 631): the ticket `Borrador de ayuda: <PRD>`, labelled `owner:product`, which the product session writes, not a coder session ([slice-prd](slice-prd.md#produces)). The final help (ticket 440) starts from those drafts: it polishes them if needed, moves them to the help app and translates them.

## Never

- Add or change a rule in the living spec: that is the test designer's diff from approved examples.
- Use real people or data: seed accounts only ([ADR-0101](../adr/0101-public-repo.md)).
