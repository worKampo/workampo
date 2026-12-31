import { and, eq } from 'drizzle-orm'
import { memberAccesses, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// What giving, changing or removing an access (#593) and removing a member (#594) read before the rules decide:
// the member it is for (with their status), every access they hold with its unit's path, and the unit asked for,
// in one batch and all inside the company.
export async function accessTargetRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The member a person is in the company, whatever their status.
    memberId: async ({ tenantId, userId }: { tenantId: string; userId: string }) =>
      (
        await db
          .select({ id: members.id })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.userId, userId)))
      )[0]?.id,

    // Undefined parts when the member or the unit is not of the company.
    read: async ({
      tenantId,
      memberId,
      unitId,
    }: {
      tenantId: string
      memberId: string
      unitId: string
    }) => {
      const [member, accesses, unit] = await db.batch([
        db
          .select({ id: members.id, userId: members.userId, status: members.status })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.id, memberId))),
        db
          .select({
            id: memberAccesses.id,
            roleKey: memberAccesses.roleKey,
            unitId: memberAccesses.unitId,
            unitPath: units.path,
            isUnitActive: units.isActive,
          })
          .from(memberAccesses)
          .innerJoin(units, and(eq(units.id, memberAccesses.unitId), eq(units.tenantId, tenantId)))
          .where(and(eq(memberAccesses.tenantId, tenantId), eq(memberAccesses.memberId, memberId))),
        db
          .select({ id: units.id, path: units.path, isActive: units.isActive })
          .from(units)
          .where(and(eq(units.tenantId, tenantId), eq(units.id, unitId))),
      ])

      return { member: member[0], accesses, unit: unit[0] }
    },

    // What removing a member reads before the rules decide (#594): the member, undefined when not of the company,
    // the role and unit of every access they hold, and who owns the company, in one batch.
    readMember: async ({ tenantId, memberId }: { tenantId: string; memberId: string }) => {
      const [member, accesses, owners] = await db.batch([
        db
          .select({ id: members.id, userId: members.userId, status: members.status })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.id, memberId))),
        db
          .select({
            id: memberAccesses.id,
            createdAt: memberAccesses.createdAt,
            roleKey: memberAccesses.roleKey,
            unitId: memberAccesses.unitId,
            unitPath: units.path,
          })
          .from(memberAccesses)
          .innerJoin(units, and(eq(units.id, memberAccesses.unitId), eq(units.tenantId, tenantId)))
          .where(and(eq(memberAccesses.tenantId, tenantId), eq(memberAccesses.memberId, memberId))),
        db
          .select({ userId: members.userId })
          .from(memberAccesses)
          .innerJoin(
            members,
            and(eq(members.id, memberAccesses.memberId), eq(members.tenantId, tenantId)),
          )
          .where(
            and(
              eq(memberAccesses.tenantId, tenantId),
              eq(memberAccesses.unitId, tenantId),
              eq(memberAccesses.roleKey, 'owner'),
            ),
          ),
      ])

      return { member: member[0], accesses, ownerId: owners[0]?.userId }
    },
  }
}
