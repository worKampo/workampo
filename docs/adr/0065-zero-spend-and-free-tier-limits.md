---
status: accepted
date: 2026-11-12
---

# ADR-0065: Zero spend and free-tier limits

## Context

Preliminary stages should cost nothing until there are real customers. The free plans have limits that need to be known.

## Decision

- **Zero spend in the preliminary stages** (decided 2026-11-12): everything on free plans until there are real customers. No own domain (`*.workers.dev` URLs, [ADR-0011](0011-environments-without-extra-domain-cost.md) and [ADR-0014](0014-buying-a-domain-is-a-config-change.md)), free CodeRabbit ([ADR-0041](archive/0041-agent-boundaries.md)), Workers/D1/KV Free, GitHub Free with a public repo ([ADR-0043](archive/0043-public-repo.md)), Stripe in test mode ([ADR-0051](0051-stripe-checkout-and-customer-portal.md)). Any expense is an explicit decision with its reason.

- **Workers Free**: 100,000 requests/day and 10 ms of CPU per request. Enough for development and beta; production with real traffic will probably require Workers Paid ($5/month). It will be decided with data.
- **D1 Free**: 500 MB per database, 100k rows written/day. **KV Free**: 1,000 writes/day.
- **Rate limiting** (§32): GA binding, not confirmed on Free; deferred.
- **Queues**: ⚠ verify whether it is included in the free plan before using it ([ADR-0056](0056-async-work.md)).

## Consequences

- Production with real traffic will probably require Workers Paid ($5/month); to be decided with data.
- Rate limiting is deferred.
- Pending check: ⚠ verify whether Queues is included in the free plan before using it.

## Updates

- 2026-12-09 (the person, ticket 293): signs to reconsider a provider. Reconsidering means writing a new ADR that supersedes the one that chose it, or only its points about that provider while the old one stays `accepted` ([ADR index](README.md)). [ADR-0053](archive/0053-code-conventions.md)'s capability adapters and [ADR-0077](0077-database-engines-behind-the-repos.md)'s repos keep that change small, and it is never a reaction to one bad day. Each is a reason to open that discussion:
  - **Limits**: a database nearing its size cap (D1: 500 MB per database on Free), the daily rows written or read, the number of databases, or Workers CPU time per request (10 ms on Free) and requests per day (100,000 on Free), in a regular month and not in a peak.
  - **Price or terms**: a change of the plan's price, of its limits or of its conditions of use, or a feature we depend on moving to a more expensive plan.
  - **Region or capability**: a customer needs data in a region the provider lacks, or a capability it does not offer (for example a Postgres engine for a shard, [ADR-0010](0010-shard-1-from-v1.md)).
  - **When it is looked at**: in the monthly review ([ADR-0040](0040-process-metrics-and-monthly-review.md)), one question per provider listed under `services` in `project.yaml`: is any of these signs close in a regular month? A sign that is close becomes an issue with the milestone that fits, which opens that discussion.
- 2026-12-19 (the person, 2026-12-13, ticket 455): Queues is on Workers Free since 2026-02-04, with 10,000 operations a day and one day of retention; the check is closed and the queue pattern, with its `paid-plan` mark, is [ADR-0096](0096-queues.md).
