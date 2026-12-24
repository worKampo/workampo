import { and, eq, sql } from 'drizzle-orm'
import { auditEvents } from '#server/db/schema/shard-audit.d1'
import { isLastChange, type PastChange } from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import { parsed } from './history-page.d1.repo'

// A change already in the history, as undoing it needs it.
export async function pastChangeRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)
  const ofCompany = ({ tenantId, id }: { tenantId: string; id: string }) =>
    and(eq(auditEvents.id, id), eq(auditEvents.tenantId, tenantId))

  return {
    find: async (asked: { tenantId: string; id: string }) => {
      const [row] = await db
        .select({
          id: auditEvents.id,
          action: auditEvents.action,
          targetId: auditEvents.targetId,
          createdAt: auditEvents.createdAt,
          changes: auditEvents.changes,
          consequences: auditEvents.consequences,
        })
        .from(auditEvents)
        .where(ofCompany(asked))

      return row && parsed(row)
    },

    // Whether it is still the last one of its datum.
    isLast: async ({ tenantId, change }: { tenantId: string; change: PastChange }) => {
      const [row] = await db
        .select({ isLast: sql<number>`${isLastChange({ ...change, tenantId })}`.as('is_last') })
        .from(auditEvents)
        .where(ofCompany({ tenantId, id: change.id }))

      return row?.isLast === 1
    },
  }
}
