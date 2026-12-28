import { newId } from '@workampo/server/crypto/uuid'
import { and, eq, gt, sql } from 'drizzle-orm'
import type { InvitationRole } from '#domain/companies/invitations/invitation-access/invitation-access'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { units } from '#server/db/schema/shard.d1'
import { invitationAccesses, invitations } from '#server/db/schema/shard-invitations.d1'
import {
  type AuditActor,
  isLastChange,
  type PastChange,
  rowExists,
  selectRow,
  writeTellingEntries,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import { accessChangesOf, accessEventOf } from '../members/assignment-writes.d1.repo'

type Held = { id: string; roleKey: InvitationRole }

type AccessWrite = {
  tenantId: string
  invitationId: string
  unit: { id: string; path: string }
  // The access it had there when the rules read it, and the role it is left with; null for none.
  from: Held | null
  to: InvitationRole | null
  at: string
  by: AuditActor
  undoes?: PastChange | undefined
}

// The accesses an open invitation will give (#692): their read and their write, with no rule of who may change them. One per unit.
export async function invitationAccessWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Whether an id is of an invitation of the company, whatever became of it, and not of a person.
    isInvitation: async ({ tenantId, id }: { tenantId: string; id: string }) => {
      const rows = await db
        .select({ id: invitations.id })
        .from(invitations)
        .where(and(eq(invitations.tenantId, tenantId), eq(invitations.id, id)))

      return rows.length > 0
    },

    // The invitation, whatever became of it, every access it has with its unit, on or off, and the unit asked for. What
    // is not of the company is undefined.
    read: async ({
      tenantId,
      invitationId,
      unitId,
    }: {
      tenantId: string
      invitationId: string
      unitId: string
    }) => {
      const [[invitation], accesses, [unit]] = await db.batch([
        db
          .select({ status: invitations.status, expiresAt: invitations.expiresAt })
          .from(invitations)
          .where(and(eq(invitations.tenantId, tenantId), eq(invitations.id, invitationId))),
        db
          .select({
            id: invitationAccesses.id,
            roleKey: invitationAccesses.roleKey,
            // Not `units.id`: in a `batch()` two columns of the same name are one.
            unitId: invitationAccesses.unitId,
            unitPath: units.path,
            isUnitActive: units.isActive,
          })
          .from(invitationAccesses)
          .innerJoin(
            units,
            and(eq(units.id, invitationAccesses.unitId), eq(units.tenantId, tenantId)),
          )
          .where(
            and(
              eq(invitationAccesses.tenantId, tenantId),
              eq(invitationAccesses.invitationId, invitationId),
            ),
          ),
        db
          .select({ id: units.id, path: units.path, isActive: units.isActive })
          .from(units)
          .where(and(eq(units.tenantId, tenantId), eq(units.id, unitId))),
      ])

      return { invitation, accesses, unit }
    },

    // Gives, changes or removes the access, with its entry in the history, only while the invitation is open and in time
    // and everything is as the rules saw it: the access it had there (or none) and the unit in the same place. Removing
    // leaves it another access on a unit that is on: of two removals at once, the second writes nothing. With `undoes`,
    // only while that is the last change of the access. The entry it left, or none when it wrote nothing.
    write: async (change: AccessWrite) => {
      const { tenantId, invitationId, unit, from, to, at, by, undoes } = change
      const id = newId()
      const isWritten = sql`EXISTS (SELECT 1 FROM core_audit_events e WHERE e.id = ${id} AND e.tenant_id = ${tenantId})`
      const isOpen = rowExists(
        invitations,
        and(
          eq(invitations.tenantId, tenantId),
          eq(invitations.id, invitationId),
          eq(invitations.status, 'pending'),
          gt(invitations.expiresAt, at),
        ),
      )
      const allowed = sql`${isOpen} AND ${from ? holds(change, from) : isFree(change)}`
      const { written } = await writeTellingEntries(db, {
        change: [statement()],
        entries: [
          {
            id,
            undoesId: undoes?.id,
            tenantId,
            event: accessEventOf(change),
            targetId: invitationId,
            changes: accessChangesOf(change),
            // Nobody gains or loses anything until it is accepted.
            consequences: [],
            units: { direct: [unit.id], above: pathIds(unit.path) },
            when: undoes ? sql`${allowed} AND ${isLastChange({ ...undoes, tenantId })}` : allowed,
            by,
            at,
          },
        ],
      })

      return written

      // The entry goes in first, on the conditions; the access then only looks for it.
      function statement() {
        if (from === null)
          return db
            .insert(invitationAccesses)
            .select(
              sql`${selectRow(invitationAccesses, { id: newId(), tenantId, invitationId, roleKey: to, unitId: unit.id, createdAt: at })} WHERE ${isWritten}`,
            )
        const held = and(
          eq(invitationAccesses.id, from.id),
          eq(invitationAccesses.tenantId, tenantId),
          isWritten,
        )

        return to === null
          ? db.delete(invitationAccesses).where(held)
          : db.update(invitationAccesses).set({ roleKey: to }).where(held)
      }
    },
  }
}

// It still has that access, on the unit where it was, and, to remove it, another one that would let the person in.
function holds({ tenantId, invitationId, unit, to }: AccessWrite, from: Held) {
  const held = sql`EXISTS (SELECT 1 FROM core_invitation_access a
    JOIN core_units u ON u.id = a.unit_id AND u.tenant_id = a.tenant_id AND u.path = ${unit.path}
    WHERE a.tenant_id = ${tenantId} AND a.invitation_id = ${invitationId} AND a.id = ${from.id} AND a.role_key = ${from.roleKey})`
  if (to !== null) return held

  return sql`${held} AND EXISTS (SELECT 1 FROM core_invitation_access other
    JOIN core_units u ON u.id = other.unit_id AND u.tenant_id = other.tenant_id AND u.is_active = 1
    WHERE other.tenant_id = ${tenantId} AND other.invitation_id = ${invitationId} AND other.id <> ${from.id})`
}

// The unit is on, where it was, and the invitation has no access there.
const isFree = ({ tenantId, invitationId, unit }: AccessWrite) =>
  sql`${rowExists(units, and(eq(units.tenantId, tenantId), eq(units.id, unit.id), eq(units.path, unit.path), eq(units.isActive, true)))}
    AND NOT ${rowExists(invitationAccesses, and(eq(invitationAccesses.tenantId, tenantId), eq(invitationAccesses.invitationId, invitationId), eq(invitationAccesses.unitId, unit.id)))}`
