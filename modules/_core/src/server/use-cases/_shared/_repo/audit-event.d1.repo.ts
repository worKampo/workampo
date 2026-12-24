import { newId } from '@workampo/server/crypto/uuid'
import { getTableColumns, is, SQL, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import {
  type AuditChange,
  type AuditConsequence,
  auditChanges,
  auditConsequences,
} from '#domain/_shared/audit-entry/audit-entry'
import type { AuditEvent } from '#domain/_shared/audit-event/audit-event'
import { auditEvents, auditEventUnits } from '#server/db/schema/shard-audit.d1'
import type { shardClient } from './shard.d1.repo'

// The company history (ADR-0097 point 6.6, ADR-0098): a repo writes a change through `writeWithHistory`, so the
// change and its entries land in one `batch()`, both or neither.

type ShardDb = Awaited<ReturnType<typeof shardClient>>
type Statement = BatchItem<'sqlite'>

// Who made a change and in which request.
export type AuditActor = { userId: string; requestId: string }

export type AuditEntry = {
  tenantId: string
  // One the module declares in its module.ts.
  event: AuditEvent
  // The company's id, the unit's, or the user id of a person.
  targetId: string
  // A `before` given as SQL is read by the database just before the change, so it is the value really replaced.
  changes: readonly (Omit<AuditChange, 'before'> & { before: string | null | SQL })[]
  consequences: readonly AuditConsequence[]
  // The units it touches (`direct`) and those above them (`above`), by id.
  units: { direct: readonly string[]; above: readonly string[] }
  // The very condition the change is written on: a change that writes nothing leaves no entry.
  when: SQL
  by: AuditActor
  at: string
}

// Writes a change (its statements, the first giving the result) with its entries. The events go before the change,
// so `when` reads the rows as the change will find them; their units go after it, with its new rows,
// names and paths there.
export async function writeWithHistory<T extends Statement>(
  db: ShardDb,
  { change, entries }: { change: readonly [T, ...Statement[]]; entries: readonly AuditEntry[] },
): Promise<T['_']['result']> {
  // Entries of one change share their date, so their ids, in order, keep them in the order given.
  const ids = entries.map(() => newId()).sort()
  const identified = entries.map((entry, index) => ({ id: ids[index] ?? newId(), entry }))
  const events = identified.map((entry) => db.insert(auditEvents).select(eventRow(entry)))
  const units = identified.map((entry) => db.insert(auditEventUnits).select(unitRows(entry)))
  const results = await db.batch([...events, ...change, ...units] as unknown as [
    Statement,
    ...Statement[],
  ])

  return results[events.length] as T['_']['result']
}

// Whether a row of `table` passes `where`: the `when` of an entry whose change is an update.
export const rowExists = (table: SQLiteTable, where: SQL | undefined): SQL =>
  sql`EXISTS (SELECT 1 FROM ${table} WHERE ${where})`

// The SELECT of an `insert().select()`: a value for every column of the table, in the order drizzle names them. A
// raw INSERT cannot go in a `batch()`: drizzle does not bind its values there.
export function selectRow<T extends SQLiteTable>(
  table: T,
  row: { [Column in keyof T['$inferSelect']]: SQL | string | number | null },
): SQL {
  const values: Record<string, SQL | string | number | null> = row
  const columns = Object.keys(getTableColumns(table)).map((column) => sql`${values[column]}`)

  return sql`SELECT ${sql.join(columns, sql`, `)}`
}

function eventRow({ id, entry }: { id: string; entry: AuditEntry }) {
  const { tenantId, event, targetId, by, at, when } = entry
  const row = selectRow(auditEvents, {
    id,
    tenantId,
    actorId: by.userId,
    action: event.key,
    targetType: event.target,
    targetId,
    changes: changesJson(entry.changes),
    consequences: JSON.stringify(auditConsequences.parse(entry.consequences)),
    requestId: by.requestId,
    createdAt: at,
  })

  return sql`${row} WHERE ${when}`
}

// Only once the event is there. One bound value for the units, whatever their number: D1 binds at most 100.
function unitRows({ id, entry }: { id: string; entry: AuditEntry }) {
  const { tenantId, units, at } = entry
  const direct = new Set(units.direct)
  const touched = JSON.stringify(
    [...new Set([...units.direct, ...units.above])].map((unitId) => ({
      id: unitId,
      direct: direct.has(unitId) ? 1 : 0,
    })),
  )
  const row = selectRow(auditEventUnits, {
    eventId: sql`e.id`,
    tenantId: sql`u.tenant_id`,
    unitId: sql`u.id`,
    unitName: sql`u.name`,
    isDirect: sql`json_extract(t.value, '$.direct')`,
    createdAt: at,
    unitPath: sql`u.path`,
  })

  return sql`${row} FROM json_each(${touched}) t
    JOIN core_units u ON u.id = json_extract(t.value, '$.id') AND u.tenant_id = ${tenantId}
    JOIN core_audit_events e ON e.id = ${id} AND e.tenant_id = ${tenantId}`
}

// The changes as JSON, each `before` given as SQL filled in by the database.
function changesJson(changes: AuditEntry['changes']): SQL {
  const known = auditChanges.parse(
    changes.map((change) => (is(change.before, SQL) ? { ...change, before: null } : change)),
  )
  let json = sql`${JSON.stringify(known)}`
  for (const [index, { before }] of changes.entries())
    if (is(before, SQL)) json = sql`json_set(${json}, ${`$[${index}].before`}, ${before})`

  return json
}
