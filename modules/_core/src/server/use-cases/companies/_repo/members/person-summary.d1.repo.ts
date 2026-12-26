import { and, desc, eq, ne, sql } from 'drizzle-orm'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { invitations } from '#server/db/schema/shard-invitations.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

export async function personSummaryRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The person as the company's shard has them and each access that is on, with its unit, and who invited
    // them with the units where that person has an access, in one batch; every join stays inside the company. No person:
    // they are not in it. No inviter: they joined without an invitation, or who invited them is gone.
    read: async ({ tenantId, userId }: { tenantId: string; userId: string }) => {
      const [[person], roles, [inviter]] = await db.batch([
        db
          .select({
            name: members.name,
            email: members.email,
            status: members.status,
            createdAt: members.createdAt,
          })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.userId, userId))),
        db
          .select({
            roleKey: assignments.roleKey,
            unitId: units.id,
            unitName: units.name,
            unitPath: units.path,
          })
          .from(assignments)
          .innerJoin(
            members,
            and(eq(members.id, assignments.memberId), eq(members.tenantId, assignments.tenantId)),
          )
          .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(members.userId, userId),
              eq(units.isActive, true),
            ),
          ),
        db
          .select({
            userId: members.userId,
            name: sql<string>`coalesce(nullif(${members.name}, ''), ${members.email})`.as(
              'inviter_name',
            ),
            unitPaths: sql<string>`(SELECT json_group_array(u.path) FROM core_assignments a
              JOIN core_units u ON u.id = a.unit_id AND u.tenant_id = a.tenant_id
              WHERE a.tenant_id = ${tenantId} AND a.member_id = ${members.id} AND u.is_active = 1)`.as(
              'unit_paths',
            ),
          })
          .from(invitations)
          .leftJoin(
            members,
            and(
              eq(members.userId, invitations.invitedByUserId),
              eq(members.tenantId, invitations.tenantId),
              ne(members.status, 'leaving'),
            ),
          )
          .where(and(eq(invitations.tenantId, tenantId), eq(invitations.acceptedUserId, userId)))
          // Who left and came back was invited twice: the last one counts, even when who sent it is gone.
          .orderBy(desc(invitations.createdAt))
          .limit(1),
      ])

      return {
        person,
        roles,
        inviter: inviter?.userId
          ? {
              userId: inviter.userId,
              name: inviter.name,
              unitPaths: JSON.parse(inviter.unitPaths) as string[],
            }
          : undefined,
      }
    },
  }
}
