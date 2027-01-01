import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq } from 'drizzle-orm'
import { companies } from '#server/db/schema/global.d1'
import { isVersion, nextVersion } from '../../_shared/_repo/row-version.d1.repo'

type Read = { name: string; logoKey: string | null; updatedAt: string; version: number }
type Rename = { tenantId: string; read: Read; name: string; at: string; by: string }

// The name of a company in DB_GLOBAL, its source (ADR-0095 point 13).
export function companyNameRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    find: (tenantId: string): Promise<Read | undefined> =>
      db
        .select({
          name: companies.name,
          logoKey: companies.logoKey,
          updatedAt: companies.updatedAt,
          version: companies.version,
        })
        .from(companies)
        .where(eq(companies.id, tenantId))
        .get(),

    // Only over the row as it was read, so `read.name` is the name really replaced. Answers the version
    // it leaves, or nothing when another change came first.
    rename: async ({ tenantId, read, name, at, by }: Rename) => {
      const written = await db
        .update(companies)
        .set({ name, updatedAt: at, updatedBy: by, version: nextVersion(companies.version) })
        .where(and(eq(companies.id, tenantId), isVersion(companies.version, read.version)))
        .returning({ version: companies.version })

      return written[0]?.version
    },
  }
}
