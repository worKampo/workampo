import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, count, eq, inArray, ne, sql } from 'drizzle-orm'
import { companies } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'

// The companies people own, from the index of DB_GLOBAL.
export function ownedCompaniesRepo(env: { DB_GLOBAL: D1Database }) {
  return {
    // How many each of them owns, but those being deleted; whoever owns none has no row.
    counts: (userIds: readonly string[]) =>
      globalDb(env)
        .select({ userId: memberships.userId, owned: count() })
        .from(memberships)
        .innerJoin(companies, eq(companies.id, memberships.tenantId))
        .where(
          and(
            // One bound value whatever how many: D1 takes at most 100 per query.
            inArray(
              memberships.userId,
              sql`(SELECT value FROM json_each(${JSON.stringify(userIds)}))`,
            ),
            eq(memberships.mainRole, 'owner'),
            ne(companies.status, 'deleting'),
          ),
        )
        .groupBy(memberships.userId),
  }
}
