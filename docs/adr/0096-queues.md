---
status: accepted
date: 2026-12-19
related: [27, 33, 44, 48, 56, 65, 95]
---

# ADR-0096: Queues

## Context

[ADR-0095](0095-company-people-live-in-their-shard.md) copies a person's name, email, avatar and code, and a company's name and logo, from `DB_GLOBAL` to the shards. The copy must not be lost, may lag by seconds and is written in another database than the one the request changed, with no atomicity between them ([ADR-0010](0010-shard-1-from-v1.md)). [ADR-0056](0056-async-work.md) designed async work around Workflows and left Queues pending a check of the free plan, as did [ADR-0065](0065-zero-spend-and-free-tier-limits.md). Cloudflare Queues is on Workers Free since 2026-02-04, with 10,000 operations a day (a message costs a write, a read and a delete, so about 3,300 messages) and one day of message retention; queues accept `--jurisdiction eu` since 2026-09-18.

## Decision

Decided by the person on 2026-12-13, with ADR-0095 (on moving the copies to a queue and writing the queue ADR in ticket 455: «Si»).

1. **When a queue and when a Workflow.** A queue for many short, independent tasks that each finish in one step and can be repeated: copies between databases, notifications. A Workflow ([ADR-0056](0056-async-work.md)) for long work with several steps whose state matters: exporting or deleting a company, importing a file. Synchronous stays the default; `ctx.waitUntil()` stays for work that can be lost.
2. **One queue per task type**, named `<task>-<env>` (`copies-local`, `copies-stg`, `copies-prod`), each with its dead-letter queue `<task>-dlq-<env>`. A message names its kind and carries what the consumer needs, never a reference it must read back from the producer's database when that value can change. Both queues are created by `scripts/cloudflare/provision/provision.mjs` with `--jurisdiction eu` ([ADR-0100](0100-identity-and-data-residency.md)), and the Worker's Wrangler configuration of each environment declares the producer binding and the consumers.
3. **Tasks can be repeated.** A message may arrive twice, late or out of order. Each one carries the date of the change it reports, and the consumer writes only when that date is newer than the one stored with the target row. The consumer touches only the rows the message names (its person or company, in its shard).
4. **Retries and dead letters.** The consumer acknowledges each message it applies and retries the one that throws; past the queue's retries (3) the message goes to the dead-letter queue. The same Worker consumes the dead-letter queue and stores each body in `DB_GLOBAL` (`core_dead_letters`), because Free keeps a message one day.
5. **The daily cron is the safety net** ([ADR-0048](0048-separate-backoffice-worker-and-account-limits.md)): it replays the stored dead letters and deletes each one it applies; it deletes those older than 7 days and reports how many, so personal data is not kept; and it compares change dates to fix any target that lags, also one whose message was never sent. A producer whose send fails does not fail the request: the cron fixes the target.
6. **Privacy.** A message body may hold personal data: it is never logged nor sent to Sentry, and a stored dead letter is deleted once applied ([ADR-0027](0027-legal-and-data-protection.md)).
7. **Free-tier mark.** Where messages are sent, a `paid-plan(ADR-0096)` mark records the daily operations cap.

## Consequences

- Good: a request answers without waiting for the shards, and a lost copy is fixed by the queue's retries or, past them, by the daily cron: on Free its query budget covers part of a big shard each day, starting each day at another row and shard, so the fix may take several days.
- Good: the pattern is ready for the next tasks (notifications, emails) with one queue each.
- Bad: two more resources per environment and a deploy token that needs `Queues: Edit`.
- Bad: on Free, about 3,300 messages a day across all queues; copies change rarely, but the cap carries a `paid-plan` mark.
- Bad: a target may lag by seconds, and by one or more days when the queue fails (the cron's daily budget on Free).
