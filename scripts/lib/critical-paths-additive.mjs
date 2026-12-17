// Whether the migrations a diff adds to one database folder only add, as SQLite itself says: the
// folder's migrations at the merge base run in an in-memory database, then each added migration
// runs as wrangler's query under a deny-by-default authorizer, and the schema before and after is
// compared. The SQL text is never parsed here; anything that cannot be judged is not additive.

import { schemaOnlyGrew, snapshot } from './critical-paths-additive-schema.mjs'

// Wrangler drops these words from a migration's text, and a control character other than tab, LF
// and CR (NUL cuts the text in C) makes the text SQLite sees differ from the one D1 runs.
const TRANSACTION = /begin\s+transaction|commit/i
const CONTROL = /(?![\t\n\r])\p{Cc}/u
// The functions ADD COLUMN runs inside, the only ones a migration may call.
const FUNCTIONS = new Set(['printf', 'substr', 'length'])
const LEDGER = 'd1_migrations'
// Wrangler's own DDL for its migrations table (AUTOINCREMENT, so `sqlite_sequence` exists before
// any migration runs).
const LEDGER_SQL = `CREATE TABLE IF NOT EXISTS ${LEDGER}(
\t\tid         INTEGER PRIMARY KEY AUTOINCREMENT,
\t\tname       TEXT UNIQUE,
\t\tapplied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);`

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
    return {
      name,
      text,
      number: Number(name.match(/^\d+/)?.[0] ?? Number.POSITIVE_INFINITY),
    }
  })
  const byName = (a, b) => (a.name > b.name) - (a.name < b.name)
  return entries.toSorted((a, b) => a.number - b.number || byName(a, b))
}

// The base applied as it is, then the added migrations judged as one unit.
function judge(base, added) {
  if (added.length === 0) return false
  // A fresh database runs by leading number: every added one must come after the whole base.
  const top = Math.max(-1, ...base.map(({ number }) => number))
  if (added.some(({ number }) => !Number.isFinite(number) || number <= top)) return false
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
      db.setAuthorizer(allow.forMigration())
      try {
        const row = name.replace(/'/g, "''")
        db.exec(`${text}\nINSERT INTO ${LEDGER} (name)\nvalues ('${row}');`)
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
// (a name absent before the run, any case, never a `sqlite_` one), and one insert into the ledger
// per migration, counted when the statement is prepared so it cannot depend on data: wrangler's own
// insert is that one, so a second is denied and the migration fails. Nothing else touches the
// ledger.
function authorizer(c, known) {
  let inserts = 0
  const isNew = (name) =>
    typeof name === 'string' &&
    !known.has(name.toLowerCase()) &&
    !name.toLowerCase().startsWith('sqlite_')
  const ledgerOnce = () => ++inserts === 1
  const notLedger = (name) => name?.toLowerCase() !== LEDGER
  const rules = {
    [c.SQLITE_CREATE_TABLE]: ({ db }) => db === 'main',
    [c.SQLITE_CREATE_INDEX]: ({ arg2, db }) => db === 'main' && notLedger(arg2),
    [c.SQLITE_ALTER_TABLE]: ({ arg1, arg2 }) => arg1 === 'main' && notLedger(arg2),
    [c.SQLITE_UPDATE]: ({ arg1, db }) => db === 'main' && arg1 === 'sqlite_master',
    [c.SQLITE_INSERT]: ({ arg1, db }) =>
      db === 'main' &&
      (arg1 === 'sqlite_master' || (arg1?.toLowerCase() === LEDGER && ledgerOnce()) || isNew(arg1)),
    [c.SQLITE_READ]: ({ db }) => db === 'main',
    [c.SQLITE_SELECT]: () => true,
    [c.SQLITE_FUNCTION]: ({ arg2 }) => FUNCTIONS.has(arg2?.toLowerCase()),
    [c.SQLITE_REINDEX]: ({ arg1, db }) => db === 'main' && isNew(arg1),
  }
  const allow = (action, ...[arg1, arg2, db]) =>
    rules[action]?.({ arg1, arg2, db }) ? c.SQLITE_OK : c.SQLITE_DENY
  // A fresh allowance for each migration's query.
  allow.forMigration = () => {
    inserts = 0
    return allow
  }
  return allow
}

// The ledger holds exactly one row per migration run so far, in order: wrangler's insert landed
// and the migration wrote nothing there itself.
function ledgerHolds(db, ran) {
  const rows = db.prepare(`SELECT name FROM ${LEDGER} ORDER BY id`).all()
  return rows.length === ran.length && rows.every((row, i) => row.name === ran[i].name)
}
