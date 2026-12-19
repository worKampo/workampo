import type { ListQuery } from '@workampo/protocol/list-query'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, count, eq, inArray } from 'drizzle-orm'
import { companies } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'

// The index of memberships in DB_GLOBAL (ADR-0095 point 3). The one rule of access, shared by
// requireMember and the list so they cannot drift: an inactive company and a membership the index does not
// hold as active find no row. requireMember then asks the member in the shard (shard-member.d1.repo.ts).
const activeMembership = (userId: string) =>
  and(
    inArray(companies.status, ['active', 'trialing']),
    eq(memberships.userId, userId),
    eq(memberships.status, 'active'),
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
          memberId: memberships.id,
        })
        .from(companies)
        .innerJoin(memberships, eq(memberships.tenantId, companies.id))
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
            tenantId: memberships.tenantId,
            shardId: companies.shardId,
            memberId: memberships.id,
          })
          .from(memberships)
          .innerJoin(companies, eq(companies.id, memberships.tenantId))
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
          .from(memberships)
          .innerJoin(companies, eq(companies.id, memberships.tenantId))
          .where(where),
      ])

      return { rows, total: counted?.total ?? 0 }
    },

    // The daily reconcile copies the shard member's status and main role into its index row, matched by
    // the shared id and also by company and person, so it never writes another person's row.
    copyFromShard: async (rows: readonly IndexCopy[]) => {
      const [first, ...rest] = rows.map((row) =>
        db
          .update(memberships)
          .set({ status: row.status, mainRole: row.mainRole })
          .where(
            and(
              eq(memberships.id, row.id),
              eq(memberships.tenantId, row.tenantId),
              eq(memberships.userId, row.userId),
            ),
          ),
      )
      if (first) await db.batch([first, ...rest])
    },
  }
}

type IndexCopy = Pick<
  typeof memberships.$inferSelect,
  'id' | 'tenantId' | 'userId' | 'status' | 'mainRole'
>
