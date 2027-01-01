import { and, eq, sql } from 'drizzle-orm'
import { coreAuditEvents } from '#module'
import { companyProfiles } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  rowExists,
  writeWithHistory,
} from '../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

type Profile = typeof companyProfiles.$inferInsert
type SettingChange<Value> = { tenantId: string; value: Value; by: AuditActor; at: string }

// The data changed one at a time, each with its event and its name in the history.
const SETTINGS = {
  defaultLanguage: {
    column: companyProfiles.defaultLanguage,
    event: coreAuditEvents['core.company.language_changed'],
    field: 'language',
  },
  timeZone: {
    column: companyProfiles.timeZone,
    event: coreAuditEvents['core.company.time_zone_changed'],
    field: 'time_zone',
  },
} as const

export async function companyProfileRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  // With its entry in the history, which tells the value really replaced. The one it already has writes nothing.
  const change = async (
    setting: keyof typeof SETTINGS,
    { tenantId, value, by, at }: SettingChange<string>,
  ) => {
    const { column, event, field } = SETTINGS[setting]
    const ofCompany = eq(companyProfiles.tenantId, tenantId)
    const isAnother = and(ofCompany, sql`${column} <> ${value}`)
    await writeWithHistory(db, {
      change: [
        db
          .update(companyProfiles)
          .set({ [setting]: value, updatedAt: at, updatedBy: by.userId })
          .where(isAnother),
      ],
      entries: [
        {
          tenantId,
          event,
          targetId: tenantId,
          changes: [
            {
              field,
              type: 'text',
              before: sql`(SELECT ${column} FROM ${companyProfiles} WHERE ${ofCompany})`,
              after: value,
            },
          ],
          consequences: [],
          units: { direct: [tenantId], above: [] },
          when: rowExists(companyProfiles, isAnother),
          by,
          at,
        },
      ],
    })
  }

  return {
    // Unawaited, for a batch(); a retried creation keeps the first profile.
    create: (profile: Profile) => db.insert(companyProfiles).values(profile).onConflictDoNothing(),

    find: async (tenantId: string) =>
      db
        .select({
          defaultLanguage: companyProfiles.defaultLanguage,
          country: companyProfiles.country,
          timeZone: companyProfiles.timeZone,
        })
        .from(companyProfiles)
        .where(eq(companyProfiles.tenantId, tenantId))
        .get(),

    changeDefaultLanguage: (input: SettingChange<Profile['defaultLanguage']>) =>
      change('defaultLanguage', input),

    changeTimeZone: (input: SettingChange<NonNullable<Profile['timeZone']>>) =>
      change('timeZone', input),
  }
}
