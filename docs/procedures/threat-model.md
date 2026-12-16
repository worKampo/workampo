# Procedure: threat model

Write a light threat model before the work; the [reviewer](../agents/reviewer.md)'s security pass checks the diff against it. The orchestrator runs it at `max` ([routing](../agents/routing.md)). Rules and checklist: [ADR-0093](../adr/0093-agents-and-harness.md), [review](../process/review.md#security-checklist); who does it: [ADR-0093](../adr/0093-agents-and-harness.md).

## When

- By what the ticket changes, not by the path it touches (the person, 2026-12-15; ticket 501; [ADR-0102](../adr/0102-no-customers-mode-and-fewer-stops.md)). Mandatory in Specify (step 2), whatever the size, when the ticket changes a critical rule: how the session is validated, who sees which company, what each role allows, the limits or billing. Adding something beside a critical rule that does not change it (a new company route behind the membership check, a table, a field) does not require it. The [refinement](refinement.md) says which it is.
- Also in every L ticket, in S hotfixes on a critical-zone path, and for any company-written content that gets rendered; elsewhere when the change calls for it.
- PRD cycle, P1, when the PRD changes a critical rule.

## Reads

Intent, examples, affected paths, [critical paths](critical-paths.md).

## Produces

The Security section of the issue: threat → control → verifiable example, one row each.

## Never

- Put exploitable details of an unpatched vulnerability in an issue or PR ([ADR-0101](../adr/0101-public-repo.md)): they go to a private advisory.
- Read secrets or `~/.workampo/`.
