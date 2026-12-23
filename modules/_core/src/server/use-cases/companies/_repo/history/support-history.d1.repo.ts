import { globalDb } from '@workampo/server/db/d1-global-db'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { and, eq, ne, sql } from 'drizzle-orm'
import type { SupportFilters } from '#domain/companies/history/history-sources/history-sources'
import { users } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'
import {
  entryColumns,
  type HistoryPage,
  oneOf,
  order,
  parsed,
  within,
} from './history-page.d1.repo'

const DATE = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_created_at')

// What the history reads in DB_GLOBAL: support's entries and the people who are no longer in the shard.
export function supportHistoryRepo(env: GlobalDbEnv) {
  const db = globalDb(env)

  return {
    // Neither who acted nor why is read: only the backoffice shows them.
    read: async ({
      tenantId,
      filters,
      limit,
      ...page
    }: HistoryPage & { filters: SupportFilters }) => {
      const { actions, targetIds } = filters
      const position = { at: sql`e.created_at`, id: sql`e.id` }
      const rows = await db
        .select(entryColumns)
        .from(sql`core_audit_events e ${DATE}`)
        .where(
          and(
            sql`e.tenant_id = ${tenantId}`,
            within(position, { ...filters, ...page }),
            actions.length > 0 ? oneOf(sql`e.action`, actions) : undefined,
            targetIds.length > 0 ? oneOf(sql`e.target_id`, targetIds) : undefined,
          ),
        )
        .orderBy(order(position, page))
        .limit(limit)

      return rows.map(parsed)
    },

    // Their names, and whether they are in the company: an entry of support may name someone who is. No row: the
    // account is deleted.
    people: ({ tenantId, userIds }: { tenantId: string; userIds: readonly string[] }) =>
      db
        .select({ userId: users.id, name: users.name, membershipId: memberships.id })
        .from(users)
        .leftJoin(
          memberships,
          and(
            eq(memberships.tenantId, tenantId),
            eq(memberships.userId, users.id),
            ne(memberships.status, 'leaving'),
          ),
        )
        .where(oneOf(sql`${users.id}`, userIds)),
  }
}
