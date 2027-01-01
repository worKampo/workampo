import { and, eq, sql } from 'drizzle-orm'
import { coreAuditEvents } from '#module'
import { companyProfiles } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  rowExists,
  writeWithHistory,
} from '../../_shared/_repo/audit-event.d1.repo'
import { isVersion, nextVersion } from '../../_shared/_repo/row-version.d1.repo'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

type Profile = typeof companyProfiles.$inferInsert
type SettingChange<Value> = {
  tenantId: string
  value: Value
  // The one the change was made on; without it, the last one wins.
  version: number | undefined
  by: AuditActor
  at: string
}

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

  // With its entry in the history, which tells the value really replaced. The one it already has writes nothing,
  // nor does a change made on another version. Answers the version it leaves, or nothing when it wrote nothing.
  const change = async (
    setting: keyof typeof SETTINGS,
    { tenantId, value, version, by, at }: SettingChange<string>,
  ) => {
    const { column, event, field } = SETTINGS[setting]
    const ofCompany = eq(companyProfiles.tenantId, tenantId)
    const isAnother = and(
      ofCompany,
      sql`${column} <> ${value}`,
      isVersion(companyProfiles.version, version),
    )
    const written = await writeWithHistory(db, {
      change: [
        db
          .update(companyProfiles)
          .set({
            [setting]: value,
            updatedAt: at,
            updatedBy: by.userId,
            version: nextVersion(companyProfiles.version),
          })
          .where(isAnother)
          .returning({ version: companyProfiles.version }),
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

    return written[0]?.version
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
          version: companyProfiles.version,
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
