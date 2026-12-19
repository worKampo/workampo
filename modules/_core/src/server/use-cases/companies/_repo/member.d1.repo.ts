import type { ListQuery } from '@workampo/protocol/list-query'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, count, eq, inArray } from 'drizzle-orm'
import { companies, members } from '#server/db/schema/global.d1'

// The one rule of access, shared by requireMember and the list so they cannot drift: an inactive
// company and a suspended or leaving member find no row.
const activeMembership = (userId: string) =>
  and(
    inArray(companies.status, ['active', 'trialing']),
    eq(members.userId, userId),
    eq(members.status, 'active'),
  )

export function memberRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    findActiveMembership: ({ slug, userId }: { slug: string; userId: string }) =>
      db
        .select({
          tenantId: companies.id,
          slug: companies.slug,
          name: companies.name,
          shardId: companies.shardId,
          memberId: members.id,
        })
        .from(companies)
        .innerJoin(members, eq(members.tenantId, companies.id))
        .where(and(eq(companies.slug, slug), activeMembership(userId)))
        .get(),

    listActiveCompanies: async (userId: string, { page, pageSize, q, sort }: ListQuery) => {
      // shortcut: the search is ASCII case-insensitive (instr over lower()); accent-insensitive search needs a normalised column, which the first list with a real search box adds
      const where = and(activeMembership(userId), listSearch(companies.name, q))
      const [rows, [counted]] = await db.batch([
        db
          .select({
            name: companies.name,
            slug: companies.slug,
            // Not companies.id: a D1 batch reads rows by column name, and two columns named id collide.
            tenantId: members.tenantId,
            shardId: companies.shardId,
            memberId: members.id,
          })
          .from(members)
          .innerJoin(companies, eq(companies.id, members.tenantId))
          .where(where)
          .orderBy(
            ...listOrderBy(sort, {
              columns: { name: { column: companies.name } },
              id: companies.id,
            }),
          )
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db
          .select({ total: count() })
          .from(members)
          .innerJoin(companies, eq(companies.id, members.tenantId))
          .where(where),
      ])

      return { rows, total: counted?.total ?? 0 }
    },
  }
}
