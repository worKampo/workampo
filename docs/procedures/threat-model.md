# Procedure: threat model

Write a light threat model before the work; the [reviewer](../agents/reviewer.md)'s security pass checks the diff against it. The orchestrator runs it at `max` ([routing](../agents/routing.md)). Rules and checklist: [ADR-0093](../adr/0093-agents-and-harness.md), [review](../process/review.md#security-checklist); who does it: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

- Specify (step 2) in L and critical zones, and in S hotfixes on a critical-zone path.
- Mandatory in critical zones and for any company-written content that gets rendered; elsewhere when the change calls for it.
- PRD cycle, P1, when the PRD touches a critical zone.

## Reads

Intent, examples, affected paths, [critical paths](critical-paths.md).

## Produces

The Security section of the issue: threat → control → verifiable example, one row each.

## Never

- Put exploitable details of an unpatched vulnerability in an issue or PR ([ADR-0043](../adr/0043-public-repo.md)): they go to a private advisory.
- Read secrets or `~/.workampo/`.
