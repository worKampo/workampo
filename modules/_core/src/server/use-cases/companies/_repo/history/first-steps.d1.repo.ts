import { and, eq, inArray, isNotNull, ne, or, type SQL, sql } from 'drizzle-orm'
import { coreAuditEvents } from '#module'
import { members, units } from '#server/db/schema/shard.d1'
import { auditEvents } from '#server/db/schema/shard-audit.d1'
import { invitations } from '#server/db/schema/shard-invitations.d1'
import { rowExists } from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// `name`: the company's in DB_GLOBAL, its source.
type OfCompany = { tenantId: string; name: string }

const REVIEWED = [
  coreAuditEvents['core.company.renamed'].key,
  coreAuditEvents['core.company.language_changed'].key,
]
const SOMEONE_WENT = [
  coreAuditEvents['core.members.removed'].key,
  coreAuditEvents['core.members.left'].key,
]

// The first steps of a company, told from what it already keeps: they have no mark of their own.
export async function firstStepsRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    read: async (company: OfCompany) => {
      const row = await db
        .select({
          isReviewed: sql<number>`${isReviewed(company)}`.as('is_reviewed'),
          hasTeam: sql<number>`${hasTeam(company.tenantId)}`.as('has_team'),
        })
        .from(units)
        .where(eq(units.id, company.tenantId))
        .get()

      return { isReviewed: row?.isReviewed === 1, hasTeam: row?.hasTeam === 1 }
    },
  }
}

const hasEntry = (tenantId: string, actions: string[]) =>
  rowExists(
    auditEvents,
    and(eq(auditEvents.tenantId, tenantId), inArray(auditEvents.action, actions)),
  )

// A new name reaches the history with its copy, seconds later: until then the root still has the one before.
const isReviewed = ({ tenantId, name }: OfCompany): SQL | undefined =>
  or(
    hasEntry(tenantId, REVIEWED),
    rowExists(units, and(eq(units.id, tenantId), isNotNull(units.name), ne(units.name, name))),
  )

// An invitation stays when it is cancelled or accepted. The row of who leaves does not, but their entry does.
const hasTeam = (tenantId: string): SQL | undefined =>
  or(
    rowExists(invitations, eq(invitations.tenantId, tenantId)),
    hasEntry(tenantId, SOMEONE_WENT),
    sql`(SELECT count(*) FROM ${members} WHERE ${eq(members.tenantId, tenantId)}) > 1`,
  )
