import { newId } from '@workampo/server/crypto/uuid'
import { and, count, eq, gte, inArray, sql } from 'drizzle-orm'
import type { InvitationRole } from '#domain/companies/invitations/invitation-access/invitation-access'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreAuditEvents } from '#module'
import { members, units } from '#server/db/schema/shard.d1'
import { invitationAccesses, invitations } from '#server/db/schema/shard-invitations.d1'
import {
  type AuditActor,
  selectRow,
  writeWithHistory,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import { peopleFit } from '../company-usage.d1.repo'

// One bound value whatever how many: D1 takes at most 100 per query.
const listOf = (values: readonly string[]) =>
  sql`(SELECT value FROM json_each(${JSON.stringify(values)}))`

export type NewInvitation = {
  altKey: string
  email: string
  token: string
  roleKey: InvitationRole
  unit: { id: string; path: string }
}

// How many people the company may invite since `since`, when its window began, and how many it may have (null, no limit).
export type InvitationLimit = { perCompany: number; since: string; maxPeople: number | null }

export async function invitationCreationRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)
  // The people a company invited since a moment, those cancelled too.
  const invitedSince = ({ tenantId, since }: { tenantId: string; since: string }) =>
    db
      .select({ people: count() })
      .from(invitations)
      .where(and(eq(invitations.tenantId, tenantId), gte(invitations.createdAt, since)))

  return {
    countSince: async (asked: { tenantId: string; since: string }) => {
      const [row] = await invitedSince(asked)

      return row?.people ?? 0
    },

    // What a request to invite is checked against: the units it names, who of its emails is in the company or has an
    // open invitation, and how many people the company invited since the window began.
    check: async ({
      tenantId,
      unitIds,
      emails,
      since,
    }: {
      tenantId: string
      unitIds: readonly string[]
      emails: readonly string[]
      since: string
    }) => {
      const [places, people, invited, [recent]] = await db.batch([
        db
          .select({ id: units.id, path: units.path, isActive: units.isActive })
          .from(units)
          .where(and(eq(units.tenantId, tenantId), inArray(units.id, listOf(unitIds)))),
        db
          .select({ email: sql<string>`lower(${members.email})`, status: members.status })
          .from(members)
          .where(
            and(
              eq(members.tenantId, tenantId),
              inArray(sql`lower(${members.email})`, listOf(emails)),
            ),
          ),
        db
          .select({ email: invitations.email })
          .from(invitations)
          .where(
            and(
              eq(invitations.tenantId, tenantId),
              eq(invitations.status, 'pending'),
              inArray(invitations.email, listOf(emails)),
            ),
          ),
        invitedSince({ tenantId, since }),
      ])

      return { places, people, invited, recent: recent?.people ?? 0 }
    },

    // All the invitations of a request with their accesses and their entries in the history, or none: the insert
    // checks itself that the key and the codes are new, that every unit is on and where it was read, that nobody
    // invited is in the company nor has an open invitation, and both limits, so nothing slips in between. False when it
    // wrote nothing.
    create: async ({
      tenantId,
      items,
      expiresAt,
      limit,
      request,
      by,
      at,
    }: {
      tenantId: string
      items: readonly NewInvitation[]
      expiresAt: string
      limit: InvitationLimit
      request: { idempotencyKey: string; bodyHash: string }
      by: AuditActor
      at: string
    }) => {
      const people = items.map((item) => ({ ...item, id: newId(), accessId: newId() }))
      const emails = listOf(people.map(({ email }) => email))
      const codes = listOf(people.map(({ altKey }) => altKey))
      const places = JSON.stringify(
        [...new Map(people.map(({ unit }) => [unit.id, unit])).values()].map(({ id, path }) => ({
          id,
          path,
        })),
      )
      const fit = peopleFit({ tenantId, at }, { adding: people.length, max: limit.maxPeople })
      const free = sql`NOT EXISTS (SELECT 1 FROM core_invitation k WHERE k.tenant_id = ${tenantId} AND k.idempotency_key = ${request.idempotencyKey})
        AND NOT EXISTS (SELECT 1 FROM core_invitation c WHERE c.tenant_id = ${tenantId} AND c.alt_key IN ${codes})
        AND NOT EXISTS (SELECT 1 FROM json_each(${places}) p LEFT JOIN core_unit u ON u.id = json_extract(p.value, '$.id')
          AND u.tenant_id = ${tenantId} AND u.is_active = 1 AND u.path = json_extract(p.value, '$.path') WHERE u.id IS NULL)
        AND NOT EXISTS (SELECT 1 FROM core_member m WHERE m.tenant_id = ${tenantId} AND lower(m.email) IN ${emails})
        AND NOT EXISTS (SELECT 1 FROM core_invitation o WHERE o.tenant_id = ${tenantId} AND o.status = 'pending' AND o.email IN ${emails})
        AND (SELECT count(*) FROM core_invitation r WHERE r.tenant_id = ${tenantId} AND r.created_at >= ${limit.since}) + ${people.length} <= ${limit.perCompany}
        AND ${fit}`
      const given = sql`json_each(${JSON.stringify(
        people.map(({ unit, ...person }) => ({ ...person, unitId: unit.id })),
      )}) g`
      const of = (key: string) => sql`json_extract(g.value, ${sql.raw(`'$.${key}'`)})`
      const row = selectRow(invitations, {
        id: of('id'),
        tenantId,
        altKey: of('altKey'),
        email: of('email'),
        token: of('token'),
        status: 'pending',
        invitedByUserId: by.userId,
        acceptedUserId: null,
        expiresAt,
        renewedAt: null,
        idempotencyKey: request.idempotencyKey,
        bodyHash: request.bodyHash,
        createdAt: at,
        updatedAt: at,
        updatedBy: by.userId,
      })
      const access = selectRow(invitationAccesses, {
        id: of('accessId'),
        tenantId,
        invitationId: sql`i.id`,
        roleKey: of('roleKey'),
        unitId: of('unitId'),
        createdAt: at,
      })
      const inserted = await writeWithHistory(db, {
        change: [
          db
            .insert(invitations)
            .select(sql`${row} FROM ${given} WHERE ${free}`)
            .returning({ id: invitations.id }),
          db
            .insert(invitationAccesses)
            .select(
              sql`${access} FROM ${given} JOIN core_invitation i ON i.id = ${of('id')} AND i.tenant_id = ${tenantId}`,
            ),
        ],
        entries: people.map(({ id, roleKey, unit }) => ({
          tenantId,
          event: coreAuditEvents['core.members.invited'],
          targetId: id,
          changes: [
            { field: 'role', type: 'role', before: null, after: roleKey },
            { field: 'unit', type: 'unit', before: null, after: unit.id },
          ],
          consequences: [],
          units: { direct: [unit.id], above: pathIds(unit.path) },
          when: free,
          by,
          at,
        })),
      })

      return inserted.length > 0
    },
  }
}
