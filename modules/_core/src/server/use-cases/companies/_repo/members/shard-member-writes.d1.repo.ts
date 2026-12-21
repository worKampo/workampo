import { and, eq, ne } from 'drizzle-orm'
import { members } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

type MemberKey = { tenantId: string; memberId: string }

// The writes of a member in the shard that #594 uses, with no rule of who may write them. Each stays inside its
// company and says whether it wrote.
export async function shardMemberWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  const ofCompany = ({ tenantId, memberId }: MemberKey) =>
    and(eq(members.id, memberId), eq(members.tenantId, tenantId))

  return {
    // The member on its way out.
    setLeaving: async ({ at, by, ...key }: MemberKey & { at: string; by: string }) =>
      (
        await db
          .update(members)
          .set({ status: 'leaving', updatedAt: at, updatedBy: by })
          .where(and(ofCompany(key), ne(members.status, 'leaving')))
          .returning({ id: members.id })
      ).length > 0,

    // Deletes the member.
    remove: async (key: MemberKey) =>
      (await db.delete(members).where(ofCompany(key)).returning({ id: members.id })).length > 0,
  }
}
