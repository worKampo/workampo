import { globalDb } from '@workampo/server/db/d1-global-db'
import { eq, inArray } from 'drizzle-orm'
import { companies, users } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'

// What the copies of ADR-0095 copy from DB_GLOBAL to the shards: a person (access's core_users), a
// company and the index rows (companies' tables). Read only; the copies write in their own domain.
// D1 binds at most 100 parameters per query: callers pass at most that many ids.
const person = {
  name: users.name,
  email: users.email,
  avatarKey: users.avatarKey,
  altKey: users.altKey,
  updatedAt: users.updatedAt,
}
const company = {
  id: companies.id,
  name: companies.name,
  logoKey: companies.logoKey,
  shardId: companies.shardId,
  updatedAt: companies.updatedAt,
}

export function copySourceRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // The person and the distinct shards of their companies, whatever the membership's status.
    personWithShards: async (userId: string) => {
      const [[found], shards] = await db.batch([
        db.select(person).from(users).where(eq(users.id, userId)),
        db
          .selectDistinct({ shardId: companies.shardId })
          .from(memberships)
          .innerJoin(companies, eq(companies.id, memberships.tenantId))
          .where(eq(memberships.userId, userId)),
      ])

      return { person: found, shardIds: shards.map(({ shardId }) => shardId) }
    },

    company: (tenantId: string) =>
      db.select(company).from(companies).where(eq(companies.id, tenantId)).get(),

    companies: (tenantIds: readonly string[]) =>
      tenantIds.length
        ? db
            .select(company)
            .from(companies)
            .where(inArray(companies.id, [...tenantIds]))
            .all()
        : Promise.resolve([]),

    // The people and the index rows of a page of shard members, in one query.
    peopleAndMemberships: async ({
      userIds,
      memberIds,
    }: {
      userIds: readonly string[]
      memberIds: readonly string[]
    }) => {
      if (!userIds.length || !memberIds.length) return { people: [], memberships: [] }
      const [people, rows] = await db.batch([
        db
          .select({ id: users.id, ...person })
          .from(users)
          .where(inArray(users.id, [...userIds])),
        db
          .select({
            id: memberships.id,
            tenantId: memberships.tenantId,
            userId: memberships.userId,
            status: memberships.status,
            mainRole: memberships.mainRole,
          })
          .from(memberships)
          .where(inArray(memberships.id, [...memberIds])),
      ])

      return { people, memberships: rows }
    },
  }
}
