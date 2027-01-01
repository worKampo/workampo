import { and, eq, ne, sql } from 'drizzle-orm'
import { coreAuditEvents } from '#module'
import { companyProfiles } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  rowExists,
  writeWithHistory,
} from '../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

type Profile = typeof companyProfiles.$inferInsert
type LanguageChange = {
  tenantId: string
  language: Profile['defaultLanguage']
  by: AuditActor
  at: string
}

export async function companyProfileRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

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

    // With its entry in the history, which tells the language really replaced. The one it already has writes nothing.
    changeDefaultLanguage: async ({ tenantId, language, by, at }: LanguageChange) => {
      const isAnother = and(
        eq(companyProfiles.tenantId, tenantId),
        ne(companyProfiles.defaultLanguage, language),
      )
      await writeWithHistory(db, {
        change: [
          db
            .update(companyProfiles)
            .set({ defaultLanguage: language, updatedAt: at, updatedBy: by.userId })
            .where(isAnother),
        ],
        entries: [
          {
            tenantId,
            event: coreAuditEvents['core.company.language_changed'],
            targetId: tenantId,
            changes: [
              {
                field: 'language',
                type: 'text',
                before: sql`(SELECT default_language FROM core_company_config WHERE tenant_id = ${tenantId})`,
                after: language,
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
    },
  }
}
