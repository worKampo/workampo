# Procedure: verification package

Check locally, before the person, that the change does what was asked, and prepare the verification package for moment 2. The orchestrator runs it; walking the app in a browser, which loads a lot of context, may go to a subagent ([ADR-0080](../adr/0080-agent-harness.md)).

## When

- Verify (step 6), all sizes; a reduced package in S.
- Release (step 10) observation window: skip until deployments exist.

## Reads

The approved examples, the issue, the diff, the [reviewer](../agents/reviewer.md)'s findings, `.work/tasks.md` and "Decisions made".

## Produces

In the issue's "Work log":

- `pnpm check` and the ticket's acceptance scenarios by `@id`, none when it adds or edits no example ([testing](testing.md#acceptance-scenarios)); the whole e2e suite runs in the PR's CI, not here.
- Each example walked locally (`wrangler dev` in the app folder) → ok or finding, classified as in [loops](../process/cycle.md#loops).
- The verification package of [ADR-0020](../adr/0020-ticket-lifecycle.md): how to start it, test list with seed accounts, what was checked automatically, decisions made, what was not checked and what is "Only verifiable in staging", and 2 to 5 places of code worth looking at with the reason.
- In S: test list, what was checked and what was not.

## Never

- Use production data or keys, or real customer data in the package.
