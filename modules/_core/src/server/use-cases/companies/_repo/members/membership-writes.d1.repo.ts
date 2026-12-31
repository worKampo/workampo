import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
import { companies } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'
import { mainContactWrites } from '../ownership-index.d1.repo'

type MembershipKey = { id: string; tenantId: string }

type Stamp = { at: string; by: string }

type MainRole = typeof memberships.$inferSelect.mainRole

// The writes of a membership in DB_GLOBAL that #593 and #594 use, with no rule of who may write them. Each
// stays inside its company and says whether it wrote. And the reads of who is leaving.
export function membershipWritesRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  const ofCompany = ({ id, tenantId }: MembershipKey) =>
    and(eq(memberships.id, id), eq(memberships.tenantId, tenantId))

  return {
    // The copy of the member's main role (their role on the root, companies-447-4), written only when it
    // differs; null when they have none there. Never on a membership leaving: its instant is the cleanup's (#594).
    setMainRole: async ({
      mainRole,
      at,
      by,
      ...key
    }: MembershipKey & Stamp & { mainRole: MainRole }) =>
      (
        await db
          .update(memberships)
          .set({ mainRole, updatedAt: at, updatedBy: by })
          .where(
            and(
              ofCompany(key),
              ne(memberships.status, 'leaving'),
              mainRole === null
                ? isNotNull(memberships.mainRole)
                : or(isNull(memberships.mainRole), ne(memberships.mainRole, mainRole)),
            ),
          )
          .returning({ id: memberships.id })
      ).length > 0,

    // The membership on its way out: from then on it lets the person in nowhere. In the same operation `owner`, who the
    // shard said owns the company at `readAt`, is left as its only main contact: nobody leaves while being it (ADR-0072
    // point 11), not even who passed the ownership and still was (#768).
    setLeaving: async ({
      at,
      by,
      owner,
      ...key
    }: MembershipKey & Stamp & { owner?: { userId: string; readAt: string } | undefined }) => {
      const leave = db
        .update(memberships)
        .set({ status: 'leaving', updatedAt: at, updatedBy: by })
        .where(and(ofCompany(key), ne(memberships.status, 'leaving')))
        .returning({ id: memberships.id })
      if (!owner) return (await leave).length > 0

      const { userId, readAt } = owner
      const [left] = await db.batch([
        leave,
        ...mainContactWrites(db, { tenantId: key.tenantId, userId, at: readAt }),
      ])

      return left.length > 0
    },

    // Undoes a setLeaving whose removal could not go on (what its rules read changed meanwhile): back to `status`,
    // only while the membership still carries that same instant and author.
    restore: async ({
      at,
      by,
      status,
      ...key
    }: MembershipKey & Stamp & { status: 'active' | 'suspended' }) =>
      (
        await db
          .update(memberships)
          .set({ status })
          .where(
            and(
              ofCompany(key),
              eq(memberships.status, 'leaving'),
              eq(memberships.updatedAt, at),
              eq(memberships.updatedBy, by),
            ),
          )
          .returning({ id: memberships.id })
      ).length > 0,

    // Whether the person is in the company and not on their way out.
    isActive: async ({ tenantId, userId }: { tenantId: string; userId: string }) =>
      (
        await db
          .select({ id: memberships.id })
          .from(memberships)
          .where(
            and(
              eq(memberships.tenantId, tenantId),
              eq(memberships.userId, userId),
              eq(memberships.status, 'active'),
            ),
          )
      ).length > 0,

    // The people of the company who cannot enter it, suspended or on their way out.
    inactiveUserIds: async (tenantId: string) =>
      (
        await db
          .select({ userId: memberships.userId })
          .from(memberships)
          .where(and(eq(memberships.tenantId, tenantId), ne(memberships.status, 'active')))
      ).map(({ userId }) => userId),

    // When and by whom the membership started leaving (#594: the cleanup deletes only what was created before
    // that instant); undefined when it is not leaving, or gone.
    leaving: (key: MembershipKey): Promise<Stamp | undefined> =>
      db
        .select({ at: memberships.updatedAt, by: memberships.updatedBy })
        .from(memberships)
        .where(and(ofCompany(key), eq(memberships.status, 'leaving')))
        .get(),

    // Removals of any company that started before `before` and have not ended (#414), some of them at random, each
    // with its company's shard. The only one here that crosses companies: the daily cron asks it, never a request.
    unfinished: ({ before, limit }: { before: string; limit: number }) =>
      db
        .select({
          tenantId: memberships.tenantId,
          shardId: companies.shardId,
          memberId: memberships.id,
          at: memberships.updatedAt,
          by: memberships.updatedBy,
        })
        .from(memberships)
        .innerJoin(companies, eq(companies.id, memberships.tenantId))
        .where(and(eq(memberships.status, 'leaving'), lt(memberships.updatedAt, before)))
        .orderBy(sql`random()`)
        .limit(limit),

    // Deletes the membership once its removal ended: the person is out of the company («removed»). Only a leaving
    // one, so a stray cleanup never removes someone active.
    remove: async (key: MembershipKey) =>
      (
        await db
          .delete(memberships)
          .where(and(ofCompany(key), eq(memberships.status, 'leaving')))
          .returning({ id: memberships.id })
      ).length > 0,
  }
}
