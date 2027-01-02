import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, desc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import { auditChanges } from '#domain/_shared/audit-entry/audit-entry'
import { SETTING_ACTIONS } from '#domain/companies/platform-settings/setting-history/setting-history'
import { users } from '#server/db/schema/global.d1'
import { staffAuditEvents, supportAuditEvents } from '#server/db/schema/global-audit.d1'
import type { SettingTarget } from './setting-change.d1.repo'

const actions = Object.values(SETTING_ACTIONS)
const ofKey = (changes: SQL, key: string) => sql`json_extract(${changes}, '$[0].field') = ${key}`
const parsed = <Row extends { changes: string }>(row: Row) => ({
  ...row,
  changes: auditChanges.parse(JSON.parse(row.changes)),
})

// What was done with a setting for whom it is, the newest first: also with the exceptions it had before this one.
export function settingHistoryRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)
  const by = sql<string | null>`coalesce(nullif(${users.name}, ''), ${users.email})`.as('by_name')

  // Outside any company: the general figures and what people have of their own.
  const outside = async ({ targetId, key }: { targetId: string; key?: string }, limit: number) => {
    const rows = await db
      .select({
        id: staffAuditEvents.id,
        at: staffAuditEvents.createdAt,
        action: staffAuditEvents.action,
        changes: staffAuditEvents.changes,
        reason: staffAuditEvents.reason,
        by,
      })
      .from(staffAuditEvents)
      .leftJoin(users, eq(users.id, staffAuditEvents.actorId))
      .where(
        and(
          eq(staffAuditEvents.targetId, targetId),
          inArray(staffAuditEvents.action, actions),
          key === undefined ? undefined : ofKey(sql`${staffAuditEvents.changes}`, key),
        ),
      )
      .orderBy(desc(staffAuditEvents.createdAt), desc(staffAuditEvents.id))
      .limit(limit)

    return rows.map(parsed)
  }

  return {
    // Every limit of a person's own.
    ofPerson: (userId: string, limit: number) => outside({ targetId: userId }, limit),

    of: async ({ key, tenantId, userId }: SettingTarget, limit: number) => {
      if (tenantId === null) return outside({ targetId: userId ?? key, key }, limit)

      const rows = await db
        .select({
          id: supportAuditEvents.id,
          at: supportAuditEvents.createdAt,
          action: supportAuditEvents.action,
          changes: supportAuditEvents.changes,
          reason: supportAuditEvents.reason,
          by,
        })
        .from(supportAuditEvents)
        .leftJoin(users, eq(users.id, supportAuditEvents.actorId))
        .where(
          and(
            eq(supportAuditEvents.tenantId, tenantId),
            eq(supportAuditEvents.targetId, userId ?? tenantId),
            inArray(supportAuditEvents.action, actions),
            ofKey(sql`${supportAuditEvents.changes}`, key),
          ),
        )
        .orderBy(desc(supportAuditEvents.createdAt), desc(supportAuditEvents.id))
        .limit(limit)

      return rows.map(parsed)
    },
  }
}
