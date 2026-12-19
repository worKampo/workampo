import { and, asc, eq, gt, gte, lt, sql } from 'drizzle-orm'
import { members } from '#server/db/schema/shard.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

// The role keys of the outer core_members row on its company's root unit, comma-separated. Written out
// in full: Drizzle leaves the columns of a one-table select unqualified, which a subquery would read as
// its own.
const roles = sql<
  string | null
>`(SELECT group_concat(a.role_key) FROM core_assignments a WHERE a.member_id = core_members.id AND a.tenant_id = core_members.tenant_id AND a.unit_id = core_members.tenant_id)`

// The id of the member at floor(start × members), start being a fraction below 1; written out as above.
const memberAt = (start: number) =>
  sql`(SELECT id FROM core_members ORDER BY id LIMIT 1 OFFSET (SELECT CAST(count(*) * ${start} AS INTEGER) FROM core_members))`

// The person inside the company, in its shard; its status is the source of truth (ADR-0095 point 4).
export async function shardMemberRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The member the index pointed at, only if it is this person's, of this company, and active.
    isActive: async ({
      tenantId,
      memberId,
      userId,
    }: {
      tenantId: string
      memberId: string
      userId: string
    }) =>
      (await db
        .select({ id: members.id })
        .from(members)
        .where(
          and(
            eq(members.id, memberId),
            eq(members.tenantId, tenantId),
            eq(members.userId, userId),
            eq(members.status, 'active'),
          ),
        )
        .get()) !== undefined,

    // Writes the copy of each person in all their members of this shard, only where the copy is older
    // than the change (ADR-0096): a repeated or late copy writes nothing. Each row is the person's own.
    applyPersonCopies: async (copies: readonly PersonCopy[]) => {
      const [first, ...rest] = copies.map((copy) =>
        db
          .update(members)
          .set({
            name: copy.name,
            email: copy.email,
            avatarKey: copy.avatarKey,
            altKey: copy.altKey,
            copiedAt: copy.changedAt,
          })
          .where(and(eq(members.userId, copy.userId), lt(members.copiedAt, copy.changedAt))),
      )
      if (first) await db.batch([first, ...rest])
    },

    // A page of the shard's members by id, with the role keys each holds on any unit of its company, for
    // the daily reconcile: from the member at floor(start × members), or after a cursor and before a bound.
    page: ({ start, after = '', before, limit }: PageQuery & { limit: number }) =>
      db
        .select({
          id: members.id,
          tenantId: members.tenantId,
          userId: members.userId,
          status: members.status,
          copiedAt: members.copiedAt,
          roleKeys: roles,
        })
        .from(members)
        .where(
          and(
            start === undefined ? gt(members.id, after) : gte(members.id, memberAt(start)),
            before === undefined ? undefined : lt(members.id, before),
          ),
        )
        .orderBy(asc(members.id))
        .limit(limit)
        .all(),
  }
}

type PageQuery = { start?: number; after?: string; before?: string }

type PersonCopy = {
  userId: string
  name: string | null
  email: string
  avatarKey: string | null
  altKey: string | null
  changedAt: string
}
