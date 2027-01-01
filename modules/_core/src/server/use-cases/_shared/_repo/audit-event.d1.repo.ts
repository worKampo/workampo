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

// A change already in the history, as what undoes it needs it.
// `inUnit`: its datum is what the target has in that unit, which any of those actions changes (a person's access).
export type PastChange = {
  id: string
  action: string
  targetId: string
  inUnit?: { unitId: string; actions: readonly string[] } | undefined
}

export type AuditEntry = {
  // Only when the change's own condition names its entry; without it, a new one.
  id?: string
  // The entry this one undoes.
  undoesId?: string | undefined
  tenantId: string
  // One the module declares in its module.ts.
  event: AuditEvent
  // The company's id, the unit's, the user id of a person, or the invitation's id of someone only invited.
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
  write: Write<T>,
): Promise<T['_']['result']> {
  return (await writeTellingEntries(db, write)).result
}

type Write<T extends Statement> = {
  // None when the entry is all there is to keep: it then has no result.
  change: readonly [T, ...Statement[]] | readonly []
  entries: readonly AuditEntry[]
}

// The same, and which entries it left: a save answers them so the change can be undone.
export async function writeTellingEntries<T extends Statement>(
  db: ShardDb,
  { change, entries }: Write<T>,
): Promise<{ result: T['_']['result']; written: { id: string; action: string }[] }> {
  // Entries of one change share their date, so their ids, in order, keep them in the order given.
  const ids = entries.map(() => newId()).sort()
  const identified = entries.map((entry, index) => ({
    id: entry.id ?? ids[index] ?? newId(),
    entry,
  }))
  const events = identified.map((entry) =>
    db
      .insert(auditEvents)
      .select(eventRow(entry))
      .returning({ id: auditEvents.id, action: auditEvents.action }),
  )
  const units = identified.map((entry) => db.insert(auditEventUnits).select(unitRows(entry)))
  const results = await db.batch([...events, ...change, ...units] as unknown as [
    Statement,
    ...Statement[],
  ])

  return {
    result: results[events.length] as T['_']['result'],
    written: (results.slice(0, events.length) as { id: string; action: string }[][]).flat(),
  }
}

// Whether a change is the last one of its datum: no entry of the same action on the same target was written after it,
// also when the value is the same again. Its values may be columns of the query around it. The order is the one of the
// writes, which only `rowid` keeps: `created_at` is set before the write, so of two changes at once the later one may
// carry the earlier date. SQLite only: in Postgres it would be an identity column. An entry that is not there is
// not the last one.
export const isLastChange = (change: {
  tenantId: SQL | string
  id: SQL | string
  action: SQL | string
  targetId: SQL | string
  inUnit?: PastChange['inUnit']
}): SQL =>
  sql`${change.id} = (SELECT latest.id FROM core_audit_event latest INDEXED BY idx_core_audit_event__tenant_id_target_id_created_at
    WHERE latest.tenant_id = ${change.tenantId} AND latest.target_id = ${change.targetId} AND ${ofDatum(change)}
    ORDER BY latest.rowid DESC LIMIT 1)`

const ofDatum = ({
  action,
  inUnit,
}: Pick<Parameters<typeof isLastChange>[0], 'action' | 'inUnit'>) =>
  inUnit
    ? sql`latest.action IN ${[...inUnit.actions]} AND EXISTS (SELECT 1 FROM core_audit_event_unit place
        WHERE place.event_id = latest.id AND place.unit_id = ${inUnit.unitId} AND place.is_direct = 1)`
    : sql`latest.action = ${action}`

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
    undoesId: entry.undoesId ?? null,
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
    JOIN core_unit u ON u.id = json_extract(t.value, '$.id') AND u.tenant_id = ${tenantId}
    JOIN core_audit_event e ON e.id = ${id} AND e.tenant_id = ${tenantId}`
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
