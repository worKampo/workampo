import { newId } from '@workampo/server/crypto/uuid'
import { and, eq, ne, sql } from 'drizzle-orm'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreAuditEvents } from '#module'
import { memberAccesses, members, units } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  isLastChange,
  type PastChange,
  rowExists,
  selectRow,
  writeTellingEntries,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

export type Role = typeof memberAccesses.$inferSelect.roleKey

const OWNER: Role = 'owner'

const EVENTS = {
  given: coreAuditEvents['core.members.access_given'],
  changed: coreAuditEvents['core.members.access_changed'],
  removed: coreAuditEvents['core.members.access_removed'],
}

// What changes the access of a person in a unit, so any of them is a later change of the others' datum. Receiving the
// ownership changes the one on the whole company.
export const ACCESS_ACTIONS = [
  ...Object.values(EVENTS),
  coreAuditEvents['core.members.ownership_transferred'],
].map(({ key }) => key)

type AccessWrite = {
  tenantId: string
  person: { memberId: string; userId: string }
  unit: { id: string; path: string }
  // The access they had there when the rules read it, and the role it is left with; null for none.
  from: { id: string; roleKey: Role } | null
  to: Role | null
  at: string
  by: AuditActor
  undoes?: PastChange | undefined
}

// The write of a member's access in the shard, with no rule of who may write it. One access per person and unit (E11).
export async function memberAccessWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Gives, changes or removes the access, with its entry in the history, only while everything is as the rules saw it:
    // the access they had (or none), and the unit in the same place, so one moved out of the caller's branch meanwhile
    // is left alone. Never an owner's access: only passing the ownership touches it. Giving and changing need the member
    // active (#594): an access given to someone leaving would outlive the cleanup. Removing leaves them another access
    // on a unit that is on (#413): of two removals at once, the second writes nothing. With `undoes`, only while that
    // is the last change of the access. The entry it left, or none when it wrote nothing.
    write: async (change: AccessWrite) => {
      const { tenantId, person, unit, from, to, at, by, undoes } = change
      const id = newId()
      const isWritten = sql`EXISTS (SELECT 1 FROM core_audit_event e WHERE e.id = ${id} AND e.tenant_id = ${tenantId})`
      const allowed = from ? holds(change, from) : isFree(change)
      const { written } = await writeTellingEntries(db, {
        change: [statementOf(change)],
        entries: [
          {
            id,
            undoesId: undoes?.id,
            tenantId,
            event: accessEventOf(change),
            targetId: person.userId,
            changes: accessChangesOf(change),
            consequences: consequencesOf(change),
            units: { direct: [unit.id], above: pathIds(unit.path) },
            when: undoes ? sql`${allowed} AND ${isLastChange({ ...undoes, tenantId })}` : allowed,
            by,
            at,
          },
        ],
      })

      return written

      // The entry goes in first, on the conditions; the access then only looks for it.
      function statementOf({ person: { memberId } }: AccessWrite) {
        if (from === null)
          return db
            .insert(memberAccesses)
            .select(
              sql`${selectRow(memberAccesses, { id: newId(), tenantId, memberId, roleKey: to, unitId: unit.id, createdAt: at })} WHERE ${isWritten}`,
            )
        const held = and(
          eq(memberAccesses.id, from.id),
          eq(memberAccesses.tenantId, tenantId),
          isWritten,
        )

        return to === null
          ? db.delete(memberAccesses).where(held)
          : db.update(memberAccesses).set({ roleKey: to, createdAt: at }).where(held)
      }
    },
  }
}

// They still hold that access, and it can be changed or removed.
const holds = ({ tenantId, unit, to }: AccessWrite, from: { id: string; roleKey: Role }) =>
  rowExists(
    memberAccesses,
    and(
      eq(memberAccesses.id, from.id),
      eq(memberAccesses.tenantId, tenantId),
      eq(memberAccesses.roleKey, from.roleKey),
      ne(memberAccesses.roleKey, OWNER),
      sql`EXISTS (SELECT 1 FROM core_unit u WHERE u.tenant_id = ${tenantId} AND u.id = ${memberAccesses.unitId} AND u.path = ${unit.path})`,
      to === null
        ? sql`EXISTS (SELECT 1 FROM core_member_access other
            JOIN core_unit u ON u.id = other.unit_id AND u.tenant_id = other.tenant_id AND u.is_active = 1
            WHERE other.tenant_id = ${tenantId} AND other.member_id = ${memberAccesses.memberId} AND other.id <> ${memberAccesses.id})`
        : sql`EXISTS (SELECT 1 FROM core_member m WHERE m.tenant_id = ${tenantId} AND m.id = ${memberAccesses.memberId} AND m.status = 'active')`,
    ),
  )

// The person is active, the unit is on, both of the company, and they have no access there.
const isFree = ({ tenantId, person: { memberId }, unit }: AccessWrite) =>
  sql`${rowExists(members, and(eq(members.tenantId, tenantId), eq(members.id, memberId), eq(members.status, 'active')))}
    AND ${rowExists(units, and(eq(units.tenantId, tenantId), eq(units.id, unit.id), eq(units.path, unit.path), eq(units.isActive, true)))}
    AND NOT ${rowExists(memberAccesses, and(eq(memberAccesses.tenantId, tenantId), eq(memberAccesses.memberId, memberId), eq(memberAccesses.unitId, unit.id)))}`

// What the entry of an access tells, be it a person's or an invitation's.
type Told = {
  unit: { id: string }
  from: { roleKey: string } | null
  to: string | null
  undoes?: PastChange | undefined
}

// An undo keeps the action of what it undoes (ADR-0098).
export function accessEventOf({ from, to, undoes }: Told) {
  const undone = Object.values(EVENTS).find(({ key }) => key === undoes?.action)
  if (undone) return undone
  if (from === null) return EVENTS.given

  return to === null ? EVENTS.removed : EVENTS.changed
}

export function accessChangesOf({ from, to, unit }: Told) {
  const role = { field: 'role', type: 'role' as const, before: from?.roleKey ?? null, after: to }
  // The unit of a role that changes is not a change: the entry names it as where it was.
  if (from !== null && to !== null) return [role]
  const place = { before: from && unit.id, after: to && unit.id }

  return [role, { field: 'unit', type: 'unit' as const, ...place }]
}

function consequencesOf({ person: { userId }, from, to }: AccessWrite) {
  if (from === null && to !== null) return [{ userId, effect: 'gains' as const, roleKey: to }]

  return from !== null && to === null
    ? [{ userId, effect: 'loses' as const, roleKey: from.roleKey }]
    : []
}
