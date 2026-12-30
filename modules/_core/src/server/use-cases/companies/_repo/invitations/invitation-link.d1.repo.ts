import { and, eq, inArray, ne, sql } from 'drizzle-orm'
import { memberAccesses, members, units } from '#server/db/schema/shard.d1'
import { invitationAccesses, invitations } from '#server/db/schema/shard-invitations.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

export type InvitedAccess = {
  roleKey: (typeof invitationAccesses.$inferSelect)['roleKey']
  unitId: string
  unitPath: string
}

// An invitation as its link finds it. The token only travels in the values of a `batch()`: the error of a single query
// names its values, and would take the link to the error tracker.
export async function invitationLinkRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The open invitation of the token, with its accesses on units that are on; the name of who invited, while they
    // are in the company, never their email; and the member the caller already is there, with their role on the root.
    find: async ({
      tenantId,
      token,
      userId,
    }: {
      tenantId: string
      token: string
      userId: string | null
    }) => {
      const asked = and(
        eq(invitations.tenantId, tenantId),
        eq(invitations.token, token),
        eq(invitations.status, 'pending'),
      )
      const [[invitation], accesses, [inviter], [member]] = await db.batch([
        db
          .select({
            id: invitations.id,
            email: invitations.email,
            expiresAt: invitations.expiresAt,
          })
          .from(invitations)
          .where(asked),
        db
          .select({
            roleKey: invitationAccesses.roleKey,
            unitId: units.id,
            unitPath: units.path,
          })
          .from(invitationAccesses)
          .innerJoin(
            invitations,
            and(
              eq(invitations.id, invitationAccesses.invitationId),
              eq(invitations.tenantId, invitationAccesses.tenantId),
            ),
          )
          .innerJoin(
            units,
            and(
              eq(units.id, invitationAccesses.unitId),
              eq(units.tenantId, tenantId),
              eq(units.isActive, true),
            ),
          )
          .where(asked)
          .orderBy(units.path),
        db
          .select({ name: members.name })
          .from(members)
          .innerJoin(
            invitations,
            and(
              eq(invitations.invitedByUserId, members.userId),
              eq(invitations.tenantId, members.tenantId),
            ),
          )
          .where(and(asked, ne(members.status, 'leaving'))),
        db
          .select({ id: members.id, status: members.status, mainRole: memberAccesses.roleKey })
          .from(members)
          .leftJoin(
            memberAccesses,
            and(
              eq(memberAccesses.memberId, members.id),
              eq(memberAccesses.tenantId, tenantId),
              eq(memberAccesses.unitId, tenantId),
            ),
          )
          .where(and(eq(members.tenantId, tenantId), eq(members.userId, userId ?? ''))),
      ])

      return {
        invitation: invitation && { ...invitation, accesses },
        invitedBy: inviter?.name || null,
        member,
      }
    },

    unitNames: async ({ tenantId, ids }: { tenantId: string; ids: readonly string[] }) => {
      const rows = await db
        .select({ id: units.id, name: units.name })
        .from(units)
        .where(
          and(
            eq(units.tenantId, tenantId),
            // One bound value whatever how many: D1 takes at most 100 per query.
            inArray(units.id, sql`(SELECT value FROM json_each(${JSON.stringify(ids)}))`),
          ),
        )

      return new Map(rows.map(({ id, name }) => [id, name ?? '']))
    },
  }
}
