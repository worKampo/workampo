// Whether the migrations a diff adds to one database folder only add, as SQLite itself says: the
// folder's migrations at the merge base run in an in-memory database, then each added migration
// runs as wrangler's query under a deny-by-default authorizer, and the schema before and after is
// compared. The SQL text is never parsed here; anything that cannot be judged is not additive.

// Wrangler drops these words from a migration's text, and a control character other than tab, LF
// and CR (NUL cuts the text in C) makes the text SQLite sees differ from the one D1 runs.
const TRANSACTION = /begin\s+transaction|commit/i
const CONTROL = /(?![\t\n\r])\p{Cc}/u
// The functions ADD COLUMN runs inside, the only ones a migration may call.
const FUNCTIONS = new Set(['printf', 'substr', 'length'])
const LEDGER = 'd1_migrations'
const LEDGER_SQL = `CREATE TABLE ${LEDGER} (id INTEGER PRIMARY KEY, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)`

// True only when every added migration is additive; false on anything else, never throws.
export function areAdditiveMigrations({ base, added } = {}) {
  try {
    return judge(migrations(base), migrations(added))
  } catch {
    return false
  }
}

// `{ path, text }` entries with their file name, in wrangler's order: leading number, then name.
function migrations(list) {
  if (!Array.isArray(list)) throw new Error('not a list')
  const entries = list.map(({ path, text }) => {
    if (typeof path !== 'string' || typeof text !== 'string') throw new Error('not a migration')
    const name = path.split(/[\\/]/).pop()
    return { name, text, number: Number(name.match(/^\d+/)?.[0] ?? Number.POSITIVE_INFINITY) }
  })
  const byName = (a, b) => (a.name > b.name) - (a.name < b.name)
  return entries.toSorted((a, b) => a.number - b.number || byName(a, b))
}

// The base applied as it is, then the added migrations judged as one unit.
function judge(base, added) {
  if (added.length === 0) return false
  if (added.some(({ text }) => TRANSACTION.test(text) || CONTROL.test(text))) return false
  const { DatabaseSync, constants } = loadSqlite()
  const db = new DatabaseSync(':memory:')
  try {
    for (const { text } of base) db.exec(text)
    db.exec(LEDGER_SQL)
    db.exec('PRAGMA foreign_keys = ON')
    const before = snapshot(db)
    const allow = authorizer(constants, new Set(before.objects.keys()))
    for (const [i, { name, text }] of added.entries()) {
      db.setAuthorizer(allow)
      try {
        db.exec(`${text}\nINSERT INTO ${LEDGER} (name) values ('${name}');`)
      } finally {
        db.setAuthorizer(null)
      }
      if (!ledgerHolds(db, added.slice(0, i + 1))) return false
    }
    return schemaOnlyGrew({ before, after: snapshot(db) })
  } finally {
    db.close()
  }
}

// node:sqlite, loaded without its ExperimentalWarning; every other warning still goes out.
function loadSqlite() {
  const emit = process.emitWarning
  process.emitWarning = function (warning, ...rest) {
    const type = typeof rest[0] === 'string' ? rest[0] : rest[0]?.type
    if (type === 'ExperimentalWarning' && /sqlite/i.test(String(warning))) return
    return emit.call(this, warning, ...rest)
  }
  try {
    return process.getBuiltinModule('node:sqlite')
  } finally {
    process.emitWarning = emit
  }
}

// What a migration may do, all in `main`: create tables and indexes, alter a table, SQLite's own
// writes to its schema, read, the ADD COLUMN functions, reindex or insert into what it creates
// (a name absent before the run, any case), and wrangler's insert into the ledger. Nothing else
// touches the ledger.
function authorizer(c, known) {
  const isNew = (name) => typeof name === 'string' && !known.has(name.toLowerCase())
  const notLedger = (name) => name?.toLowerCase() !== LEDGER
  const rules = {
    [c.SQLITE_CREATE_TABLE]: ({ db }) => db === 'main',
    [c.SQLITE_CREATE_INDEX]: ({ arg2, db }) => db === 'main' && notLedger(arg2),
    [c.SQLITE_ALTER_TABLE]: ({ arg1, arg2 }) => arg1 === 'main' && notLedger(arg2),
    [c.SQLITE_UPDATE]: ({ arg1, db }) => db === 'main' && arg1 === 'sqlite_master',
    [c.SQLITE_INSERT]: ({ arg1, db }) =>
      db === 'main' && (arg1 === 'sqlite_master' || arg1 === LEDGER || isNew(arg1)),
    [c.SQLITE_READ]: ({ db }) => db === 'main',
    [c.SQLITE_SELECT]: () => true,
    [c.SQLITE_FUNCTION]: ({ arg2 }) => FUNCTIONS.has(arg2?.toLowerCase()),
    [c.SQLITE_REINDEX]: ({ arg1, db }) => db === 'main' && isNew(arg1),
  }
  return (action, ...[arg1, arg2, db]) =>
    rules[action]?.({ arg1, arg2, db }) ? c.SQLITE_OK : c.SQLITE_DENY
}

// The ledger holds exactly one row per migration run so far, in order: wrangler's insert landed
// and the migration wrote nothing there itself.
function ledgerHolds(db, ran) {
  const rows = db.prepare(`SELECT name FROM ${LEDGER} ORDER BY id`).all()
  return rows.length === ran.length && rows.every((row, i) => row.name === ran[i].name)
}

// The schema objects by lower-case name, each table's columns and foreign keys, and a reader of
// PRAGMA table functions over the same database.
function snapshot(db) {
  const read = (name, arg) => db.prepare(`SELECT * FROM pragma_${name}(?)`).all(arg)
  const objects = new Map()
  for (const row of db.prepare('SELECT type, name, tbl_name, sql FROM main.sqlite_schema').all())
    objects.set(row.name.toLowerCase(), { ...row })
  const tables = new Map()
  for (const [key, { type, name }] of objects)
    if (type === 'table')
      tables.set(key, { columns: read('table_xinfo', name), keys: keys(read, name) })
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
function schemaOnlyGrew(states) {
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
