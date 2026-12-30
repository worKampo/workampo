import { and, eq, isNull, lte, ne, or, type SQL, sql } from 'drizzle-orm'
import { coreAuditEvents } from '#module'
import { memberAccesses, members, units } from '#server/db/schema/shard.d1'
import { invitationAccesses, invitations } from '#server/db/schema/shard-invitations.d1'
import {
  type AuditActor,
  rowExists,
  writeWithHistory,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

export type StoredInvitations = Awaited<
  ReturnType<Awaited<ReturnType<typeof invitationRepo>>['find']>
>

// What names one invitation: its id, or the code its record's address carries.
export type InvitationRef = { by: 'id' | 'altKey'; value: string }

type Change = {
  tenantId: string
  id: string
  // Every access it has, with the path its unit was read at.
  accesses: readonly { roleKey: string; unitId: string; unitPath: string }[]
  // The units above those of its accesses.
  above: readonly string[]
  by: AuditActor
  at: string
}

// The invitation still has only the accesses read, each unit where it was: what the caller may change was decided on
// those, so a unit moved meanwhile leaves the invitation as it is.
const accessesStill = ({ tenantId, id, accesses }: Pick<Change, 'tenantId' | 'id' | 'accesses'>) =>
  sql`not exists (select 1 from core_invitation_access a where a.tenant_id = ${tenantId} and a.invitation_id = ${id}
    and not exists (select 1 from json_each(${JSON.stringify(accesses)}) seen
      join core_unit u on u.tenant_id = ${tenantId} and u.id = json_extract(seen.value, '$.unitId')
        and u.path = json_extract(seen.value, '$.unitPath')
      where u.id = a.unit_id and json_extract(seen.value, '$.roleKey') = a.role_key))`

// The invitations of a company. A token only travels in the values of a `batch()`: the error of a single query names
// its values, and would take the link to the error tracker.
export async function invitationRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  const write = async (
    { tenantId, id, accesses, above, by, at }: Change,
    {
      set,
      where,
      event,
      changes,
    }: {
      set: Partial<typeof invitations.$inferInsert>
      where: SQL | undefined
      event: (typeof coreAuditEvents)[keyof typeof coreAuditEvents]
      changes: Parameters<typeof writeWithHistory>[1]['entries'][number]['changes']
    },
  ) => {
    const pending = and(
      eq(invitations.tenantId, tenantId),
      eq(invitations.id, id),
      eq(invitations.status, 'pending'),
      accessesStill({ tenantId, id, accesses }),
      where,
    )
    const written = await writeWithHistory(db, {
      change: [
        db
          .update(invitations)
          .set({ ...set, updatedAt: at, updatedBy: by.userId })
          .where(pending)
          .returning({ id: invitations.id }),
      ],
      entries: [
        {
          tenantId,
          event,
          targetId: id,
          changes,
          consequences: [],
          units: { direct: accesses.map(({ unitId }) => unitId), above },
          when: rowExists(invitations, pending),
          by,
          at,
        },
      ],
    })

    return written.length > 0
  }

  return {
    // One invitation, by its id or its code, or all those a request created, with every access and its unit, on or off, and who invited: their
    // name and the units on where they have an access, so the caller is told only of someone they may see.
    find: async ({
      tenantId,
      by,
      value,
    }: { tenantId: string } & (InvitationRef | { by: 'idempotencyKey'; value: string })) => {
      const asked = and(eq(invitations.tenantId, tenantId), eq(invitations[by], value))
      const [rows, accesses, inviters] = await db.batch([
        db
          .select({
            id: invitations.id,
            altKey: invitations.altKey,
            email: invitations.email,
            token: invitations.token,
            status: invitations.status,
            invitedByUserId: invitations.invitedByUserId,
            expiresAt: invitations.expiresAt,
            renewedAt: invitations.renewedAt,
            bodyHash: invitations.bodyHash,
            createdAt: invitations.createdAt,
          })
          .from(invitations)
          .where(asked),
        db
          .select({
            invitationId: invitationAccesses.invitationId,
            roleKey: invitationAccesses.roleKey,
            unitId: units.id,
            unitName: units.name,
            unitPath: units.path,
            unitIsActive: units.isActive,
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
            and(eq(units.id, invitationAccesses.unitId), eq(units.tenantId, tenantId)),
          )
          .where(asked),
        db
          .selectDistinct({
            userId: members.userId,
            name: sql<string>`coalesce(nullif(${members.name}, ''), ${members.email})`,
            unitPath: units.path,
          })
          .from(members)
          .innerJoin(
            invitations,
            and(
              eq(invitations.invitedByUserId, members.userId),
              eq(invitations.tenantId, members.tenantId),
            ),
          )
          .leftJoin(
            memberAccesses,
            and(eq(memberAccesses.memberId, members.id), eq(memberAccesses.tenantId, tenantId)),
          )
          .leftJoin(
            units,
            and(
              eq(units.id, memberAccesses.unitId),
              eq(units.tenantId, tenantId),
              eq(units.isActive, true),
            ),
          )
          .where(and(asked, ne(members.status, 'leaving'))),
      ])

      return { rows, accesses, inviters }
    },

    // Another link for the same invitation, the old one gone, only while it is open and was not renewed after
    // `renewedBefore`: the update checks both itself, so two renewals at once make one.
    renew: (
      change: Change,
      {
        token,
        expiresAt,
        renewedBefore,
      }: { token: string; expiresAt: string; renewedBefore: string },
    ) =>
      write(change, {
        set: { token, expiresAt, renewedAt: change.at },
        where: or(isNull(invitations.renewedAt), lte(invitations.renewedAt, renewedBefore)),
        event: coreAuditEvents['core.members.invitation_renewed'],
        changes: [],
      }),

    // The invitation closed and its link erased, only while it is open.
    cancel: (change: Change) =>
      write(change, {
        set: { status: 'cancelled', token: null },
        where: undefined,
        event: coreAuditEvents['core.members.invitation_cancelled'],
        changes: change.accesses.flatMap(({ roleKey, unitId }) => [
          { field: 'role', type: 'role' as const, before: roleKey, after: null },
          { field: 'unit', type: 'unit' as const, before: unitId, after: null },
        ]),
      }),
  }
}
