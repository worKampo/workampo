import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq } from 'drizzle-orm'
import { companies } from '#server/db/schema/global.d1'

type Read = { name: string; logoKey: string | null; updatedAt: string }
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
        })
        .from(companies)
        .where(eq(companies.id, tenantId))
        .get(),

    // Only over the row as it was read, so `read.name` is the name really replaced. Answers whether it was written.
    rename: async ({ tenantId, read, name, at, by }: Rename) => {
      const written = await db
        .update(companies)
        .set({ name, updatedAt: at, updatedBy: by })
        .where(
          and(
            eq(companies.id, tenantId),
            eq(companies.name, read.name),
            eq(companies.updatedAt, read.updatedAt),
          ),
        )
        .returning({ id: companies.id })

      return written.length > 0
    },
  }
}
