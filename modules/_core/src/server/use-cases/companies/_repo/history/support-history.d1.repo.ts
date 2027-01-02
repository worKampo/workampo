import { globalDb } from '@workampo/server/db/d1-global-db'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { and, sql } from 'drizzle-orm'
import type { SupportFilters } from '#domain/companies/history/history-sources/history-sources'
import { SETTING_ACTIONS } from '#domain/companies/platform-settings/setting-history/setting-history'
import { users } from '#server/db/schema/global.d1'
import {
  entryColumns,
  type HistoryPage,
  oneOf,
  order,
  parsed,
  SAME_REQUEST,
  within,
} from './history-page.d1.repo'

const DATE = sql.raw('INDEXED BY idx_core_audit_event_support__tenant_id_created_at')
// The company is not told that its limits were changed (#828).
const SHOWN = sql`e.action NOT IN ${Object.values(SETTING_ACTIONS)}`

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
        .from(sql`core_audit_event_support e ${DATE}`)
        .where(
          and(
            sql`e.tenant_id = ${tenantId}`,
            SHOWN,
            within(position, { ...filters, ...page }),
            actions.length > 0 ? oneOf(sql`e.action`, actions) : undefined,
            targetIds.length > 0 ? oneOf(sql`e.target_id`, targetIds) : undefined,
          ),
        )
        .orderBy(order(position, page))
        .limit(limit)

      return rows.map(parsed)
    },

    // For the backoffice: also the changes of its limits, who acted and why. The newest first.
    latestForStaff: async ({ tenantId, limit }: { tenantId: string; limit: number }) => {
      const rows = await db
        .select({
          ...entryColumns,
          reason: sql<string>`e.reason`.as('reason'),
          by: sql<string | null>`coalesce(nullif(s.name, ''), s.email)`.as('by_name'),
        })
        .from(sql`core_audit_event_support e ${DATE} LEFT JOIN core_user s ON s.id = e.actor_id`)
        .where(sql`e.tenant_id = ${tenantId}`)
        .orderBy(sql`e.created_at DESC, e.id DESC`)
        .limit(limit)

      return rows.map(parsed)
    },

    // One of support's entries, first, and the others of the same visit. A visit lasts an hour at most, so the
    // index of dates, a day around the entry, finds them without one for the request.
    entry: async ({ tenantId, id }: { tenantId: string; id: string }) => {
      const day = (offset: string) => sql`strftime('%Y-%m-%dT%H:%M:%fZ', o.created_at, ${offset})`
      const rows = await db
        .select(entryColumns)
        .from(
          sql`core_audit_event_support o CROSS JOIN core_audit_event_support e ${DATE}
            ON e.tenant_id = o.tenant_id AND e.created_at BETWEEN ${day('-1 day')} AND ${day('+1 day')}
              AND e.request_id = o.request_id`,
        )
        .where(sql`o.id = ${id} AND o.tenant_id = ${tenantId} AND ${SHOWN}`)
        .orderBy(sql`e.id = ${id} DESC, e.created_at DESC, e.id DESC`)
        .limit(SAME_REQUEST + 1)

      return rows.map(parsed)
    },

    // The names of the accounts of people who left the company. No row: the account is deleted.
    accounts: (userIds: readonly string[]) =>
      db
        .select({ userId: users.id, name: users.name })
        .from(users)
        .where(oneOf(sql`${users.id}`, userIds)),
  }
}
