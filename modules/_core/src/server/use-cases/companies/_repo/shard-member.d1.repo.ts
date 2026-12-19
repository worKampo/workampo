import { and, eq } from 'drizzle-orm'
import { members } from '#server/db/schema/shard.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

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
  }
}
