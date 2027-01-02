---
status: accepted
date: 2027-01-01
related: [48, 73, 95, 97, 98, 101]
---

# ADR-0109: Platform settings live in the code; `DB_GLOBAL` keeps only what staff changed

## Context

Companies, people, places and saved views need a limit that worKampo can raise for everyone or for one customer without a deploy ([ticket 827](https://github.com/worKampo/workampo/issues/827)). Until now the only one, the saved views, was a variable of the environment: the same for everybody, and changed by hand. [ADR-0095](0095-company-people-live-in-their-shard.md) says what lives in `DB_GLOBAL` and what in a shard, but not where a decision of worKampo about a company goes.

## Decision

Approved by the person on 2027-01-01 with this text in front: «ok entonces tabla en global», «apruebo»; and on the requests, «Sí, tabla común». It completes ADR-0095.

1. Each setting is declared in code, by the module that owns it: key, type, first figure, allowed range and who can have an exception. It is never a secret, and only something worth changing without a deploy.
2. `core_platform_setting`, in `DB_GLOBAL`, holds one row per change: key, company (optional), person (optional) and value. No row means the figure in the code. The closest row wins: a person in a company, then the company or the person, then the general one.
3. It is not copied to the shards: it is worKampo's decision about a company, not the company's own data, and the backoffice reads it for all of them.
4. `core_request`, also in `DB_GLOBAL`, holds what a company or a person asks worKampo for, and the answer. It is one table for every kind of request, with a `kind` column; the first kind is a higher limit. It is apart from the settings because a request is what the customer wants, not what was decided, and its answer outlives the exception. The history says what happened; this table says what is still waiting.
5. Only the backoffice writes settings. Feature switches keep their own table, and the limits against abuse stay in Cloudflare's variables.

## Consequences

- Each check of a limit reads `DB_GLOBAL` once more, only where something is added or its form is opened.
- The first figures are public, as the code is. They are shown to whoever reaches them, unlike the limits against abuse ([ADR-0101](0101-public-repo.md)).
- A limit is not a lock: two people adding at the same time may go over it by one, and lowering it deletes nothing.
- The settings of a company or a person are deleted with them, by the foreign keys.
- `core_request` is created by the ticket that first writes in it ([829](https://github.com/worKampo/workampo/issues/829)).
