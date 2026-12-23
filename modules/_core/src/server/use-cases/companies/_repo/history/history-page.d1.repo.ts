import type { CursorPosition } from '@workampo/server/http/cursor-query'
import { type SQL, sql } from 'drizzle-orm'
import {
  type AuditChange,
  type AuditConsequence,
  auditChanges,
  auditConsequences,
} from '#domain/_shared/audit-entry/audit-entry'
import type { MembershipStatus } from '#domain/companies/permissions/membership/membership'

// What the two reads of the history share: the company's own entries (its shard) and support's (DB_GLOBAL).

// Without statistics SQLite would take the index of dates, so a query names its own.
export const TARGET = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_target_id_created_at')
export const ACTOR = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_actor_id_created_at')

export const memberColumns = {
  userId: sql<string>`m.user_id`.as('user_id'),
  name: sql<string | null>`m.name`.as('name'),
  status: sql<MembershipStatus>`m.status`.as('status'),
}

export type HistoryPage = {
  tenantId: string
  descending: boolean
  // The last row already seen: the page starts after it.
  after: CursorPosition | null
  limit: number
}

// How many other entries of the same request a record brings, the newest ones.
export const SAME_REQUEST = 20

export type HistoryRow = {
  id: string
  createdAt: string
  action: string
  targetType: 'company' | 'unit' | 'member'
  targetId: string
  changes: AuditChange[]
  consequences: AuditConsequence[]
}

// The columns that place an entry in the list.
export type Position = { at: SQL; id: SQL }

export const order = (
  { at, id }: Position,
  { descending }: Pick<HistoryPage, 'descending'>,
): SQL => (descending ? sql`${at} DESC, ${id} DESC` : sql`${at} ASC, ${id} ASC`)

// The period (`from` inclusive, `to` exclusive) from the row already seen on. One bound on each side: given two,
// SQLite may walk the index from the wider one and read again every page before this one.
export function within(
  { at, id }: Position,
  {
    from,
    to,
    descending,
    after,
  }: Pick<HistoryPage, 'descending' | 'after'> & { from: string; to: string | null },
): SQL {
  const seen = after && sql`(${after.at}, ${after.id})`
  const lower =
    seen && !descending && after.at >= from ? sql`(${at}, ${id}) > ${seen}` : sql`${at} >= ${from}`
  const upper =
    seen && descending && (to === null || after.at < to)
      ? sql`(${at}, ${id}) < ${seen}`
      : to !== null && sql`${at} < ${to}`

  return upper ? sql`${lower} AND ${upper}` : lower
}

// One value keeps the index's own order, so the page stops at its last row; several are one bound parameter,
// whatever their number (D1 allows 100).
export const oneOf = (column: SQL, values: readonly string[]): SQL =>
  values.length === 1
    ? sql`${column} = ${values[0]}`
    : sql`${column} IN (SELECT value FROM json_each(${JSON.stringify(values)}))`

export const entryColumns = {
  id: sql<string>`e.id`.as('id'),
  createdAt: sql<string>`e.created_at`.as('created_at'),
  action: sql<string>`e.action`.as('action'),
  targetType: sql<HistoryRow['targetType']>`e.target_type`.as('target_type'),
  targetId: sql<string>`e.target_id`.as('target_id'),
  changes: sql<string>`e.changes`.as('changes'),
  consequences: sql<string>`e.consequences`.as('consequences'),
}

export const parsed = <Row extends { changes: string; consequences: string }>(row: Row) => ({
  ...row,
  changes: auditChanges.parse(JSON.parse(row.changes)),
  consequences: auditConsequences.parse(JSON.parse(row.consequences)),
})
