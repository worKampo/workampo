import { and, eq, lt, ne, or, sql } from 'drizzle-orm'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreAuditEvents } from '#module'
import { memberAccesses, members, units } from '#server/db/schema/shard.d1'
import { lastViews, views } from '#server/db/schema/shard-views.d1'
import {
  type AuditActor,
  rowExists,
  writeWithHistory,
} from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

type MemberKey = { tenantId: string; memberId: string }

// An access as the rules of a removal read it.
type Seen = { id: string; createdAt: string; roleKey: string; unitId: string; unitPath: string }

type Leaving = MemberKey & { userId: string; at: string; by: AuditActor; seen: readonly Seen[] }

const statusOf = ({ tenantId, memberId }: MemberKey) =>
  sql`(SELECT m.status FROM core_member m WHERE m.tenant_id = ${tenantId} AND m.id = ${memberId})`

const OWNER: typeof memberAccesses.$inferSelect.roleKey = 'owner'

// The writes of a member in the shard that #594 uses, with no rule of who may write them. Each stays inside its
// company.
export async function shardMemberWritesRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  const ofCompany = ({ tenantId, memberId }: MemberKey) =>
    and(eq(members.id, memberId), eq(members.tenantId, tenantId))

  return {
    // The member on its way out, from `at`, with its entry in the history, only while their accesses are still the
    // ones the rules read (`seen`: the same rows and roles, created at the same instant, on units at the same place). An
    // access given, changed or moved since writes nothing, so a removal never goes beyond what was allowed (#594). A member
    // already leaving keeps the instant they started and leaves no other entry. One batch; says whether the member is
    // leaving now: false when what the rules read changed, or the member is gone.
    setLeaving: async ({ userId, at, by, seen, ...key }: Leaving) => {
      // One bound parameter however many accesses (D1 allows 100 per query): the rows as JSON, read by json_each.
      const asSeen = sql`(${memberAccesses.id}, ${memberAccesses.createdAt}, ${memberAccesses.roleKey}, ${units.path}) in (select
        json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]')
        from json_each(${JSON.stringify(seen.map((access) => [access.id, access.createdAt, access.roleKey, access.unitPath]))}))`
      const changed = sql`exists (select 1 from ${memberAccesses} inner join ${units}
        on ${units.tenantId} = ${memberAccesses.tenantId} and ${units.id} = ${memberAccesses.unitId}
        where ${memberAccesses.tenantId} = ${key.tenantId} and ${memberAccesses.memberId} = ${key.memberId} and not ${asSeen})`
      const starts = and(ofCompany(key), ne(members.status, 'leaving'), sql`not ${changed}`)
      const left = await writeWithHistory(db, {
        change: [
          // Before the update, in the same batch: the member is leaving already, or is about to.
          db
            .select({ id: members.id })
            .from(members)
            .where(and(ofCompany(key), or(eq(members.status, 'leaving'), sql`not ${changed}`))),
          db
            .update(members)
            .set({ status: 'leaving', updatedAt: at, updatedBy: by.userId })
            .where(starts),
        ],
        entries: [
          {
            tenantId: key.tenantId,
            // Nobody removes themselves: when it is their own doing they left (#768), also if the cron writes it.
            event:
              coreAuditEvents[by.userId === userId ? 'core.members.left' : 'core.members.removed'],
            targetId: userId,
            changes: [
              { field: 'membership', type: 'status', before: statusOf(key), after: null },
              ...seen.flatMap(({ roleKey, unitId }) => [
                { field: 'role', type: 'role' as const, before: roleKey, after: null },
                { field: 'unit', type: 'unit' as const, before: unitId, after: null },
              ]),
            ],
            consequences: seen.map(({ roleKey }) => ({ userId, effect: 'loses', roleKey })),
            units: {
              direct: seen.map(({ unitId }) => unitId),
              above: seen.flatMap(({ unitPath }) => pathIds(unitPath)),
            },
            when: rowExists(members, starts),
            by,
            at,
          },
        ],
      })

      return left.length > 0
    },

    // The cleanup that ends a removal, in one batch: the member to leaving at `before` (if a failure left them
    // active), their accesses created strictly before that instant deleted, then the views they saved and the last
    // ones they used, and the member, only while leaving.
    // An access created later stays (E20), and a retry deletes nothing new. An owner's access, its member and
    // their views are never deleted (ownership passes first, even if it passed after the rules read). Says whether the member is
    // gone, so the membership is deleted only then.
    finishRemoval: async ({ before, by, ...key }: MemberKey & { before: string; by: string }) => {
      const holdsOwner = sql`exists (select 1 from ${memberAccesses} where ${memberAccesses.tenantId} = ${key.tenantId} and ${memberAccesses.memberId} = ${key.memberId} and ${memberAccesses.roleKey} = ${OWNER})`
      const goes = sql`not ${holdsOwner}`
      const [, , , , , left] = await db.batch([
        db
          .update(members)
          .set({ status: 'leaving', updatedAt: before, updatedBy: by })
          .where(and(ofCompany(key), ne(members.status, 'leaving'))),
        db
          .delete(memberAccesses)
          .where(
            and(
              eq(memberAccesses.tenantId, key.tenantId),
              eq(memberAccesses.memberId, key.memberId),
              lt(memberAccesses.createdAt, before),
              ne(memberAccesses.roleKey, OWNER),
            ),
          ),
        db
          .delete(views)
          .where(and(eq(views.tenantId, key.tenantId), eq(views.memberId, key.memberId), goes)),
        db
          .delete(lastViews)
          .where(
            and(eq(lastViews.tenantId, key.tenantId), eq(lastViews.memberId, key.memberId), goes),
          ),
        db.delete(members).where(and(ofCompany(key), eq(members.status, 'leaving'), goes)),
        db.select({ id: members.id }).from(members).where(ofCompany(key)),
      ])
      return left.length === 0
    },
  }
}
