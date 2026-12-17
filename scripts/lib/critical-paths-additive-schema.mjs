// The schema half of the additive judgement: a snapshot of a database's objects, columns and
// foreign keys, and the comparison that says the schema only grew.
// Used by critical-paths-additive.mjs.

const LEDGER = 'd1_migrations'

// The schema objects by lower-case name, each table's columns and foreign keys, and a reader of
// PRAGMA table functions over the same database.
export function snapshot(db) {
  const read = (name, arg) => db.prepare(`SELECT * FROM pragma_${name}(?)`).all(arg)
  const objects = new Map()
  for (const row of db.prepare('SELECT type, name, tbl_name, sql FROM main.sqlite_schema').all())
    objects.set(row.name.toLowerCase(), { ...row })
  const tables = new Map()
  for (const [key, { type, name }] of objects)
    if (type === 'table')
      tables.set(key, {
        columns: read('table_xinfo', name),
        keys: keys(read, name),
      })
  return { objects, tables, read }
}

// A table's foreign keys, one per id, with their columns in order.
function keys(read, table) {
  const byId = new Map()
  for (const { id, seq, from, to, ...rest } of read('foreign_key_list', table)) {
    const key = byId.get(id) ?? { ...rest, from: [], to: [] }
    key.from[seq] = from
    key.to[seq] = to
    byId.set(id, key)
  }
  return [...byId.values()]
}

// Every old object is kept (a table only gains columns at its end), and every new one only adds:
// a table whose foreign keys point to keys, or an index.
export function schemaOnlyGrew(states) {
  const { before, after } = states
  for (const [key, old] of before.objects) {
    const now = after.objects.get(key)
    if (now?.type !== old.type || now.tbl_name !== old.tbl_name) return false
    if (now.sql !== old.sql && !(old.type === 'table' && tableGrew(states, key))) return false
  }
  for (const [key, object] of after.objects) {
    if (before.objects.has(key)) continue
    if (object.type === 'table') {
      if (!after.tables.get(key).keys.every((fk) => pointsToKey(after, fk))) return false
    } else if (object.type !== 'index') return false
    else if (before.objects.has(object.tbl_name.toLowerCase()) && !simpleIndex(after, object))
      return false
  }
  return true
}

// A table that only gained plain columns at its end (not hidden, not a key, not NOT NULL without
// a default other than NULL), its old foreign keys kept and each new one pointing to a key.
function tableGrew({ before, after }, key) {
  const old = before.tables.get(key)
  const now = after.tables.get(key)
  if (now.columns.length <= old.columns.length) return false
  if (!old.columns.every((column, i) => JSON.stringify(column) === JSON.stringify(now.columns[i])))
    return false
  const added = now.columns.slice(old.columns.length)
  const unset = (value) => value === null || /^[\s(]*null[\s)]*$/i.test(value)
  if (added.some((c) => c.hidden !== 0 || c.pk !== 0 || (c.notnull && unset(c.dflt_value))))
    return false
  const left = old.keys.map((fk) => JSON.stringify(fk))
  for (const fk of now.keys) {
    const at = left.indexOf(JSON.stringify(fk))
    if (at >= 0) left.splice(at, 1)
    else if (!pointsToKey(after, fk)) return false
  }
  return left.length === 0
}

// A foreign key whose parent is an existing table, not the ledger, with a declared primary key,
// and whose columns (or the implicit key) are that key's, in order.
function pointsToKey(after, fk) {
  const parent = fk.table.toLowerCase()
  const table = after.tables.get(parent)
  if (!table || parent === LEDGER) return false
  const primary = table.columns
    .filter((c) => c.pk > 0)
    .toSorted((a, b) => a.pk - b.pk)
    .map((c) => c.name.toLowerCase())
  if (primary.length === 0 || primary.length !== fk.from.length) return false
  if (fk.to.every((to) => to === null)) return true
  return fk.to.every((to, i) => to?.toLowerCase() === primary[i])
}

// A plain index on an existing table: not unique, not partial, made by CREATE INDEX, every key a
// column.
function simpleIndex(after, { name, tbl_name: table }) {
  const entry = after.read('index_list', table).find((index) => index.name === name)
  if (entry?.unique !== 0 || entry.partial !== 0 || entry.origin !== 'c') return false
  return after
    .read('index_xinfo', name)
    .filter((column) => column.key === 1)
    .every((column) => column.cid >= 0)
}
