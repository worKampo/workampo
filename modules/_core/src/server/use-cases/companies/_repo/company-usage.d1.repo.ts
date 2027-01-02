import { and, count, eq, gt, isNotNull, ne, type SQL, sql } from 'drizzle-orm'
import { members, units } from '#server/db/schema/shard.d1'
import { invitations } from '#server/db/schema/shard-invitations.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

type PeopleAsked = { tenantId: string; at: string }

// Its people, but those leaving, and its open invitations that have not expired.
const inside = ({ tenantId }: PeopleAsked) =>
  and(eq(members.tenantId, tenantId), ne(members.status, 'leaving'))
const invited = ({ tenantId, at }: PeopleAsked) =>
  and(
    eq(invitations.tenantId, tenantId),
    eq(invitations.status, 'pending'),
    gt(invitations.expiresAt, at),
  )

// Whether `adding` more fit under `max` (null, no limit), for a write that checks it itself: several at once do not
// pass it.
export const peopleFit = (
  asked: PeopleAsked,
  { adding, max }: { adding: number; max: number | null },
): SQL =>
  max === null
    ? sql`1`
    : sql`((SELECT count(*) FROM ${members} WHERE ${inside(asked)}) + (SELECT count(*) FROM ${invitations} WHERE ${invited(asked)})) + ${adding} <= ${max}`

// How much a company has of what its limits count, in its shard.
export async function companyUsageRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    people: async (asked: PeopleAsked) => {
      const [[here], [coming]] = await db.batch([
        db.select({ people: count() }).from(members).where(inside(asked)),
        db.select({ people: count() }).from(invitations).where(invited(asked)),
      ])

      return (here?.people ?? 0) + (coming?.people ?? 0)
    },
    // Its units, those turned off too, but never the company itself.
    places: async (tenantId: string) => {
      const [row] = await db
        .select({ places: count() })
        .from(units)
        .where(and(eq(units.tenantId, tenantId), isNotNull(units.parentId)))

      return row?.places ?? 0
    },
  }
}
