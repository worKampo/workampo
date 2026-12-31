import { newId } from '@workampo/server/crypto/uuid'
import { foldedColumn } from '@workampo/server/db/d1-fold-sql'
import { and, eq, inArray, type SQL, sql } from 'drizzle-orm'
import { coreAuditEvents } from '#module'
import { memberAccesses, members } from '#server/db/schema/shard.d1'
import {
  type AuditActor,
  rowExists,
  writeTellingEntries,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import type { Role } from './member-access-writes.d1.repo'

type PersonKey = { tenantId: string; userId: string }

type Pass = { tenantId: string; from: string; to: string; at: string; by: AuditActor }

// Who holds the ownership of a company and who may receive it, in its shard, with no rule of who may ask.
export async function ownershipRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  // The access of a person to the whole company (its root unit, whose id is the company's), with that role.
  const onRoot = ({ tenantId, userId, roleKey }: PersonKey & { roleKey: Role }, member?: SQL) =>
    and(
      eq(memberAccesses.tenantId, tenantId),
      eq(memberAccesses.unitId, tenantId),
      eq(memberAccesses.roleKey, roleKey),
      inArray(
        memberAccesses.memberId,
        db
          .select({ id: members.id })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.userId, userId), member)),
      ),
    )
  const isOwner = (person: PersonKey) => onRoot({ ...person, roleKey: 'owner' })
  const mayReceive = (person: PersonKey) =>
    onRoot({ ...person, roleKey: 'admin' }, eq(members.status, 'active'))

  const isThere = async (where: SQL | undefined) =>
    (await db.select({ id: memberAccesses.id }).from(memberAccesses).where(where)).length > 0

  return {
    isOwner: (person: PersonKey) => isThere(isOwner(person)),

    // An administrator of the whole company, active in it.
    mayReceive: (person: PersonKey) => isThere(mayReceive(person)),

    // Everyone who may receive it, by name, or by email who has none.
    candidates: (tenantId: string) =>
      db
        .select({ userId: members.userId, name: members.name, email: members.email })
        .from(memberAccesses)
        .innerJoin(
          members,
          and(eq(members.id, memberAccesses.memberId), eq(members.tenantId, tenantId)),
        )
        .where(
          and(
            eq(memberAccesses.tenantId, tenantId),
            eq(memberAccesses.unitId, tenantId),
            eq(memberAccesses.roleKey, 'admin'),
            eq(members.status, 'active'),
          ),
        )
        .orderBy(foldedColumn(sql`coalesce(${members.name}, ${members.email})`), members.userId),

    // Swaps the two roles with their entry in the history, only while `from` still owns the company and `to` may still
    // receive it: both or neither, so there is always one owner. Both accesses take a new date, which is what a
    // removal under way compares to decide again (#594). Whether it wrote.
    pass: async ({ tenantId, from, to, at, by }: Pass) => {
      const id = newId()
      const owner = { tenantId, userId: from }
      const receiver = { tenantId, userId: to }
      const isWritten = sql`EXISTS (SELECT 1 FROM core_audit_event e WHERE e.id = ${id} AND e.tenant_id = ${tenantId})`
      const { written } = await writeTellingEntries(db, {
        // The entry goes in first, on the conditions; the accesses then only look for it.
        change: [
          db
            .update(memberAccesses)
            .set({ roleKey: 'admin', createdAt: at })
            .where(and(isOwner(owner), isWritten)),
          db
            .update(memberAccesses)
            .set({ roleKey: 'owner', createdAt: at })
            .where(and(mayReceive(receiver), isWritten)),
        ],
        entries: [
          {
            id,
            tenantId,
            event: coreAuditEvents['core.members.ownership_transferred'],
            targetId: to,
            changes: [{ field: 'owner', type: 'person', before: from, after: to }],
            consequences: [],
            units: { direct: [tenantId], above: [] },
            when: sql`${rowExists(memberAccesses, isOwner(owner))} AND ${rowExists(memberAccesses, mayReceive(receiver))}`,
            by,
            at,
          },
        ],
      })

      return written.length > 0
    },
  }
}
