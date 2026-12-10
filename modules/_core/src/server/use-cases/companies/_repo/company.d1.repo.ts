import { globalDb } from '@workampo/server/db/d1-global-db'
import { eq } from 'drizzle-orm'
import { companies } from '#server/db/schema/global.d1'

export function companyRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // Any status counts, including deleting: the slug stays reserved until the company is gone.
    slugExists: async (slug: string) =>
      (await db
        .select({ id: companies.id })
        .from(companies)
        .where(eq(companies.slug, slug))
        .get()) !== undefined,
  }
}
