# Procedure: document

Document step (7): everything besides code that must ship in the same PR as the code. The orchestrator runs it; why: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

Any size, when the change is visible ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md)). The living-spec coverage check runs in every M and L ticket.

## Reads

The approved examples, the diff, the living-spec diff, the UI section and its approved screenshots.

## Produces

- **Living-spec coverage**: every changed behaviour is in the living-spec diff. A gap is a finding for the [test designer](../agents/test-designer.md), not filled here.
- **Help** ([ADR-0025](../adr/0025-user-help-with-starlight.md)) and **changelog entry** in customer language ([ADR-0026](../adr/0026-user-changelog.md)). Skip until the app that hosts them exists, and say so.
- **Screenshots** ([ADR-0028](../adr/0028-images-in-documentation.md)). Skip until `pnpm docs:screenshots` exists, and say so.

## Never

- Add or change a rule in the living spec: that is the test designer's diff from approved examples.
- Use real people or data: seed accounts only ([ADR-0043](../adr/0043-public-repo.md)).
