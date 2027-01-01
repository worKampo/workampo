# Seeds

Example data for local, test and staging ([ADR-0044](../../../docs/adr/0044-migrations-reference-data-seeds-and-backfills.md), in SQL since [ADR-0074](../../../docs/adr/0074-seeds-in-sql.md)). Never reference data: that is a data migration.

| Folder    | Database                                      |
| --------- | --------------------------------------------- |
| `global/` | `DB_GLOBAL` (`global-local`, `global-stg`)    |
| `shard/`  | `DB_SHARD_1` (`shard-1-local`, `shard-1-stg`) |

- Each folder holds `.sql` files applied in name order (`0001-companies.sql`, `0002-members.sql`).
- Deterministic: fixed IDs and fixed dates, never `random()` or the current time.
- Idempotent: `INSERT … ON CONFLICT DO NOTHING` (or `DO UPDATE`), so a second run changes nothing.
- A file ending in `.local.sql` is only for a developer's machine: `pnpm db:seed`, `pnpm dev` and the browser journeys apply it, staging never does.
- Emails only on the test domains of [review](../../../docs/process/review.md#no-entra).

`global/0001-access.sql` holds the users and identities of the fake identity provider and an expired session; some users have no name. `global/0003-staff.local.sql` holds worKampo's team for the local backoffice, one person of each role: `bo.owner@example.com`, `bo.admin@example.com` and `bo.support@example.com`. `global/0002-companies.sql` and `shard/0001-companies.sql` hold four companies on `shard-1` (one with a long unicode name), a user in three of them, a suspended membership and the owners. Every user and company has a fixed code (`alt_key`); each membership is in the index `core_user_membership` (with its main role) of `DB_GLOBAL`, and in the shard's `core_member` with the copy of the person; root units carry the company's name. One member has a saved view of the structure. How to run it: [seeds procedure](../../../docs/procedures/seeds.md).
