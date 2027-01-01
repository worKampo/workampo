// What a database has inside: its tables and its applied migrations, and how to empty it. Shared by the
// staging reset, the deploy and the local data. `where` is the target of d1.mjs, plus --persist-to in local.
import { parseRows } from './d1.mjs'

// d1_migrations is dropped with the rest so the migrations rebuild schema and reference data.
const LIST_TABLES =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'"

export function query({ db, where, sql }, wrangler) {
  const args = ['d1', 'execute', db, ...where, '--json', '--command', sql]
  return parseRows(wrangler(args, { capture: true }))
}

export const tablesOf = ({ db, where }, wrangler) =>
  query({ db, where, sql: LIST_TABLES }, wrangler).map((row) => row.name)

/** The migrations a database has applied, given its tables: a new one has no record yet. */
export function appliedMigrations({ db, where, tables }, wrangler) {
  if (!tables.includes('d1_migrations')) return []
  return query({ db, where, sql: 'SELECT name FROM d1_migrations' }, wrangler).map((r) => r.name)
}

/** The applied migrations that this code does not have: the database is of another history. */
export const unknownMigrations = ({ applied, known }) => applied.filter((n) => !known.includes(n))

export function wipeSql(tables) {
  // Deferred foreign keys let tables drop in any order. IF EXISTS: the deploy repeats a command whose
  // answer was lost, and the first one may have dropped them.
  const drops = tables.map((t) => `DROP TABLE IF EXISTS "${t}"`)
  return ['PRAGMA defer_foreign_keys = ON', ...drops].join(';\n')
}
