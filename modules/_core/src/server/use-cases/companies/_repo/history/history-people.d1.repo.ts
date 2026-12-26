import { type SQL, sql } from 'drizzle-orm'
import { invitations } from '#server/db/schema/shard-invitations.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import { ACTOR, memberColumns, TARGET } from './history-page.d1.repo'

// The people the company's own entries name, for the filters of its history.
export async function historyPeopleRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // Everyone the company's own entries name as who did them or whom they are about, those of them still in the
    // company and those only invited, in one batch.
    named: async (tenantId: string) => {
      const [actors, targets, members, invited] = await db.batch([
        db.select({ userId: sql<string>`id`.as('id') }).from(sql`(${actorsOf(tenantId)})`),
        db.select({ userId: sql<string>`id`.as('id') }).from(sql`(${targetsOf(tenantId)})`),
        db
          .select(memberColumns)
          .from(sql`core_members m`)
          .where(
            sql`m.tenant_id = ${tenantId} AND m.user_id IN (${actorsOf(tenantId)} UNION ${targetsOf(tenantId)})`,
          ),
        db
          .select({ id: invitations.id, email: invitations.email })
          .from(invitations)
          .where(
            sql`${invitations.tenantId} = ${tenantId} AND ${invitations.id} IN (${targetsOf(tenantId)})`,
          ),
      ])

      return { actors, targets, members, invited }
    },
  }
}

// Each value of a column once, jumping in its index from one to the next: as many steps as there are values, not as
// entries.
const eachOnce = (tenantId: string, { column, index }: { column: SQL; index: SQL }): SQL => sql`
  WITH RECURSIVE each(id) AS (
    SELECT min(${column}) FROM core_audit_events e ${index} WHERE e.tenant_id = ${tenantId}
    UNION ALL
    SELECT (SELECT min(${column}) FROM core_audit_events e ${index}
      WHERE e.tenant_id = ${tenantId} AND ${column} > each.id) FROM each WHERE each.id IS NOT NULL)
  SELECT id FROM each WHERE id IS NOT NULL`

const actorsOf = (tenantId: string): SQL =>
  sql`SELECT id FROM (${eachOnce(tenantId, { column: sql`e.actor_id`, index: ACTOR })})`

// An id is of one type, so one of its entries says which.
const targetsOf = (tenantId: string): SQL => sql`
  SELECT id FROM (${eachOnce(tenantId, { column: sql`e.target_id`, index: TARGET })}) t
  WHERE 'member' = (SELECT e.target_type FROM core_audit_events e ${TARGET}
    WHERE e.tenant_id = ${tenantId} AND e.target_id = t.id LIMIT 1)`
