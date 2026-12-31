import { and, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import type { CompanyCopy, CompanyRename } from '#domain/companies/copy-message'
import { coreAuditEvents } from '#module'
import { units } from '#server/db/schema/shard.d1'
import { auditEvents } from '#server/db/schema/shard-audit.d1'
import { type AuditEntry, writeTellingEntries } from '../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

type RootCopy = Omit<CompanyCopy, 'kind' | 'shardId'>

// The copy of each company's name and logo in its root unit, with the history entry of a change of name.
export async function rootCopyRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  // Only the root, and only where the copy is null or older than the change (ADR-0096): a repeated or late copy
  // writes nothing, and no other unit or company.
  const write = (copy: RootCopy) =>
    db
      .update(units)
      .set({ name: copy.name, logoKey: copy.logoKey, copiedAt: copy.changedAt })
      .where(
        and(
          eq(units.id, copy.tenantId),
          eq(units.tenantId, copy.tenantId),
          isNull(units.parentId),
          or(isNull(units.copiedAt), lt(units.copiedAt, copy.changedAt)),
        ),
      )

  // The entries already there, from an earlier delivery of the same message.
  const writtenEntries = async (ids: string[]) => {
    if (ids.length === 0) return new Set<string>()
    const rows = await db
      .select({ id: auditEvents.id })
      .from(auditEvents)
      .where(inArray(auditEvents.id, ids))

    return new Set(rows.map(({ id }) => id))
  }

  return {
    // A name that arrives after a newer one still leaves its entry: the change was made, whatever came later.
    apply: async (copies: readonly RootCopy[]) => {
      const [first, ...rest] = copies.map(write)
      if (!first) return

      const renames = new Map(
        copies.flatMap((copy) =>
          copy.renamed ? [[copy.renamed.entryId, entryOf(copy, copy.renamed)] as const] : [],
        ),
      )
      const written = await writtenEntries([...renames.keys()])
      await writeTellingEntries(db, {
        change: [first, ...rest],
        entries: [...renames].filter(([id]) => !written.has(id)).map(([, entry]) => entry),
      })
    },
  }
}

const entryOf = (
  { tenantId, name, changedAt }: RootCopy,
  { entryId, before, userId, requestId }: CompanyRename,
): AuditEntry => ({
  id: entryId,
  tenantId,
  event: coreAuditEvents['core.company.renamed'],
  targetId: tenantId,
  changes: [{ field: 'name', type: 'text', before, after: name }],
  consequences: [],
  units: { direct: [tenantId], above: [] },
  when: sql`EXISTS (SELECT 1 FROM core_unit WHERE id = ${tenantId} AND parent_id IS NULL)`,
  by: { userId, requestId },
  at: changedAt,
})
