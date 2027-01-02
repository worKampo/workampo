import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { platformSettings } from '#server/db/schema/global-settings.d1'

// What was changed of the platform's settings (ADR-0109). Only the backoffice writes them.
export function platformSettingRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // The changes of a setting that reach those people in that company: the general one and theirs. With no company,
    // none of any company.
    changesFor: ({
      key,
      tenantId,
      userIds,
    }: {
      key: string
      tenantId: string | null
      userIds: readonly string[]
    }) =>
      db
        .select({
          tenantId: platformSettings.tenantId,
          userId: platformSettings.userId,
          value: platformSettings.value,
        })
        .from(platformSettings)
        .where(
          and(
            eq(platformSettings.key, key),
            or(
              isNull(platformSettings.tenantId),
              tenantId === null ? undefined : eq(platformSettings.tenantId, tenantId),
            ),
            or(
              isNull(platformSettings.userId),
              // One bound value whatever how many: D1 takes at most 100 per query.
              inArray(
                platformSettings.userId,
                sql`(SELECT value FROM json_each(${JSON.stringify(userIds)}))`,
              ),
            ),
          ),
        ),
  }
}
