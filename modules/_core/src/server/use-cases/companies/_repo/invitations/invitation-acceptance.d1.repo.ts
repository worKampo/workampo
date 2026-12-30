import { newId } from '@workampo/server/crypto/uuid'
import { and, eq, gt, sql } from 'drizzle-orm'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreAuditEvents } from '#module'
import { memberAccesses, members } from '#server/db/schema/shard.d1'
import { invitations } from '#server/db/schema/shard-invitations.d1'
import {
  type AuditActor,
  rowExists,
  selectRow,
  writeWithHistory,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import type { InvitedAccess } from './invitation-link.d1.repo'

export async function invitationAcceptanceRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The invitation used, its link erased, and the person in the company with its accesses, or nothing: the update
    // checks itself that the link is still the open one, in time, with exactly the accesses read, and that the person
    // is not in. So a renewal, a cancellation, a unit switched off or moved, or a second press meanwhile write nothing.
    // The token travels in a `batch()`, whose errors do not name its values. False when it wrote nothing.
    accept: async ({
      tenantId,
      invitationId,
      token,
      accesses,
      memberId,
      person: { userId, ...copy },
      by,
      at,
    }: {
      tenantId: string
      invitationId: string
      token: string
      // Those on units that are on, as they were read.
      accesses: readonly InvitedAccess[]
      memberId: string
      // The copy of the person, as core_user had it at `copiedAt`.
      person: {
        userId: string
        name: string | null
        email: string
        avatarKey: string | null
        altKey: string | null
        copiedAt: string
      }
      by: AuditActor
      at: string
    }) => {
      const given = JSON.stringify(accesses.map((access) => ({ ...access, id: newId() })))
      const onNow = sql`FROM core_invitation_access a
        JOIN core_unit u ON u.id = a.unit_id AND u.tenant_id = a.tenant_id AND u.is_active = 1`
      const asRead = sql`JOIN json_each(${given}) g ON json_extract(g.value, '$.unitId') = a.unit_id
        AND json_extract(g.value, '$.unitPath') = u.path AND json_extract(g.value, '$.roleKey') = a.role_key`
      const ofInvitation = sql`a.tenant_id = ${tenantId} AND a.invitation_id = ${invitationId}`
      const isOut = sql`NOT EXISTS (SELECT 1 FROM core_member m WHERE m.tenant_id = ${tenantId} AND m.user_id = ${userId})`
      const open = and(
        eq(invitations.tenantId, tenantId),
        eq(invitations.id, invitationId),
        eq(invitations.token, token),
        eq(invitations.status, 'pending'),
        gt(invitations.expiresAt, at),
        sql`(SELECT count(*) ${onNow} WHERE ${ofInvitation}) = ${accesses.length}`,
        sql`(SELECT count(*) ${onNow} ${asRead} WHERE ${ofInvitation}) = ${accesses.length}`,
        isOut,
      )
      const member = selectRow(members, {
        id: memberId,
        tenantId,
        userId,
        status: 'active',
        ...copy,
        createdAt: at,
        updatedAt: at,
        updatedBy: userId,
      })
      const memberAccess = selectRow(memberAccesses, {
        id: sql`json_extract(g.value, '$.id')`,
        tenantId,
        memberId,
        roleKey: sql`a.role_key`,
        unitId: sql`a.unit_id`,
        createdAt: at,
      })
      const written = await writeWithHistory(db, {
        change: [
          db
            .update(invitations)
            .set({
              status: 'accepted',
              token: null,
              acceptedUserId: userId,
              updatedAt: at,
              updatedBy: userId,
            })
            .where(open)
            .returning({ id: invitations.id }),
          // Only what follows the update above: this person's acceptance, of this very moment.
          db.insert(members).select(
            sql`${member} FROM core_invitation i WHERE i.tenant_id = ${tenantId} AND i.id = ${invitationId}
                AND i.status = 'accepted' AND i.accepted_user_id = ${userId} AND i.updated_at = ${at} AND ${isOut}`,
          ),
          db.insert(memberAccesses).select(
            sql`${memberAccess} ${onNow} ${asRead} WHERE ${ofInvitation}
                AND EXISTS (SELECT 1 FROM core_member m WHERE m.tenant_id = ${tenantId} AND m.id = ${memberId})`,
          ),
        ],
        entries: [
          {
            tenantId,
            event: coreAuditEvents['core.members.invitation_accepted'],
            targetId: userId,
            changes: accesses.flatMap(({ roleKey, unitId }) => [
              { field: 'role', type: 'role' as const, before: null, after: roleKey },
              { field: 'unit', type: 'unit' as const, before: null, after: unitId },
            ]),
            consequences: accesses.map(({ roleKey }) => ({
              userId,
              effect: 'gains' as const,
              roleKey,
            })),
            units: {
              direct: accesses.map(({ unitId }) => unitId),
              above: accesses.flatMap(({ unitPath }) => pathIds(unitPath)),
            },
            when: rowExists(invitations, open),
            by,
            at,
          },
        ],
      })

      return written.length > 0
    },
  }
}
