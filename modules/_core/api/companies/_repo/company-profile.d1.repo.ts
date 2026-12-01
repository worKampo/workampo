import { companyProfiles } from '@workampo/core/db/schema/shard.d1'
import { eq } from 'drizzle-orm'
import { shardClient } from '../../_shared/tenancy/shard.d1.repo'

export async function companyProfileRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Unawaited, for a batch(); a retried creation keeps the first profile.
    create: (profile: typeof companyProfiles.$inferInsert) =>
      db.insert(companyProfiles).values(profile).onConflictDoNothing(),

    findDefaultLanguage: async (tenantId: string) =>
      (
        await db
          .select({ defaultLanguage: companyProfiles.defaultLanguage })
          .from(companyProfiles)
          .where(eq(companyProfiles.tenantId, tenantId))
          .get()
      )?.defaultLanguage,
  }
}
