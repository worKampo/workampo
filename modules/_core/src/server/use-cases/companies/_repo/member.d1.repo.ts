import type { ListQuery } from '@workampo/protocol/list-query'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, count, eq, inArray, lte, ne } from 'drizzle-orm'
import { companies, companyContacts, users } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'
import { mainContactWrites } from './ownership-index.d1.repo'

// The index of memberships in DB_GLOBAL (ADR-0095 point 3). The one rule of access, shared by
// requireMember and the list so they cannot drift: an inactive company and a membership the index does not
// hold as active find no row. requireMember then asks the member in the shard (shard-member.d1.repo.ts).
const activeMembership = (userId: string) =>
  and(
    inArray(companies.status, ['active', 'trialing']),
    eq(memberships.userId, userId),
    eq(memberships.status, 'active'),
  )

// users belongs to access: the copies of the person (ADR-0095 point 5) read it here, the same decided
// exception as company creation, so the shard members get their copy. Read only.
const person = {
  name: users.name,
  email: users.email,
  avatarKey: users.avatarKey,
  altKey: users.altKey,
  updatedAt: users.updatedAt,
}

export function memberRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    findActiveMembership: ({ slug, userId }: { slug: string; userId: string }) =>
      db
        .select({
          tenantId: companies.id,
          slug: companies.slug,
          name: companies.name,
          altKey: companies.altKey,
          shardId: companies.shardId,
          version: companies.version,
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
            altKey: companies.altKey,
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

    // The people and the index rows of a page of shard members, and the main contacts of the companies whose owner is
    // in it, in one query. D1 binds at most 100 parameters per query: callers pass fewer ids than that.
    peopleAndIndexRows: async ({
      userIds,
      memberIds,
      ownedIds,
    }: {
      userIds: readonly string[]
      memberIds: readonly string[]
      ownedIds: readonly string[]
    }) => {
      if (!userIds.length || !memberIds.length) return { people: [], indexRows: [], contacts: [] }
      const [people, indexRows, contacts] = await db.batch([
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
        db
          .select({ tenantId: companyContacts.tenantId, userId: companyContacts.userId })
          .from(companyContacts)
          .where(
            and(
              eq(companyContacts.topic, 'main'),
              inArray(companyContacts.tenantId, [...ownedIds]),
            ),
          ),
      ])

      return { people, indexRows, contacts }
    },

    // The daily reconcile copies the shard member's status and main role into its index row, matched by
    // the shared id and also by company and person, so it never writes another person's row. A membership on its
    // way out is never written back (#594): its removal started in DB_GLOBAL, and the shard follows. Each of `contacts`,
    // an owner, is left as the only main contact of their company (#360). `readAt` is from before the shard was read:
    // what was written later may be newer than what the shard said then, and is left for the next run.
    copyFromShard: async ({ rows, contacts, readAt }: ShardCopies) => {
      const copies = rows.map((row) =>
        db
          .update(memberships)
          .set({ status: row.status, mainRole: row.mainRole })
          .where(
            and(
              eq(memberships.id, row.id),
              eq(memberships.tenantId, row.tenantId),
              eq(memberships.userId, row.userId),
              ne(memberships.status, 'leaving'),
              lte(memberships.updatedAt, readAt),
            ),
          ),
      )
      const [first, ...rest] = [
        ...copies,
        ...contacts.flatMap((owner) => mainContactWrites(db, { ...owner, at: readAt })),
      ]
      if (first) await db.batch([first, ...rest])
    },
  }
}

type ShardCopies = {
  rows: readonly IndexCopy[]
  contacts: readonly { tenantId: string; userId: string }[]
  readAt: string
}

type IndexCopy = Pick<
  typeof memberships.$inferSelect,
  'id' | 'tenantId' | 'userId' | 'status' | 'mainRole'
>
