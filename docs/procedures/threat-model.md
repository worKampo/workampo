# Procedure: threat model

A short table written before building, when the ticket changes a critical rule: how a session is validated, who sees which company, what each role allows, the limits, payments, or content that a company writes and others see. Adding something beside one of those rules without changing it does not need it.

It goes in the ticket's plan, one row each: what could go wrong → what prevents it → the test that proves it. What to look for: the [security list](../process/review.md#security).

Never write in an issue, a plan or a PR how to exploit a vulnerability that is not fixed yet ([ADR-0101](../adr/0101-public-repo.md)): it goes in a private advisory.
