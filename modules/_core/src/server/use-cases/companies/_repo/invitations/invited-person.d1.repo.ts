import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { companies, users } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'

type MainRole = typeof memberships.$inferSelect.mainRole

// What DB_GLOBAL knows of who opens the link of an invitation. `users` belongs to access: read only, the same decided
// exception as company creation, so the new member gets its copy of the person.
export function invitedPersonRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // The company, only while people can enter it.
    company: (tenantId: string) =>
      db
        .select({
          tenantId: companies.id,
          slug: companies.slug,
          name: companies.name,
          shardId: companies.shardId,
        })
        .from(companies)
        .where(and(eq(companies.id, tenantId), inArray(companies.status, ['active', 'trialing'])))
        .get(),

    // The person and their membership of the company, if any. `copiedAt` is the date the member's copy carries.
    person: async ({ tenantId, userId }: { tenantId: string; userId: string }) => {
      const [[person], [membership]] = await db.batch([
        db
          .select({
            userId: users.id,
            name: users.name,
            email: users.email,
            avatarKey: users.avatarKey,
            altKey: users.altKey,
            copiedAt: users.updatedAt,
          })
          .from(users)
          .where(eq(users.id, userId)),
        db
          .select({ memberId: memberships.id })
          .from(memberships)
          .where(and(eq(memberships.tenantId, tenantId), eq(memberships.userId, userId))),
      ])

      return { person, memberId: membership?.memberId ?? null }
    },

    // The company in the person's list. It may be repeated: the same member writes nothing. A row of an earlier
    // member, whose removal never ended here, becomes this one's.
    addMembership: async ({
      memberId,
      tenantId,
      userId,
      mainRole,
      at,
    }: {
      memberId: string
      tenantId: string
      userId: string
      mainRole: MainRole
      at: string
    }) => {
      const row = {
        id: memberId,
        status: 'active' as const,
        mainRole,
        createdAt: at,
        updatedAt: at,
        updatedBy: userId,
      }
      await db
        .insert(memberships)
        .values({ tenantId, userId, ...row })
        .onConflictDoUpdate({
          target: [memberships.tenantId, memberships.userId],
          set: row,
          setWhere: ne(memberships.id, memberId),
        })
    },
  }
}
