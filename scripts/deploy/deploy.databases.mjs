// The databases of an environment before the new code: the new migrations or, when the history started
// again and there are no customers, all of them rebuilt from zero (ADR-0033).
import { join } from 'node:path'
import { parse } from 'yaml'
import { d1Config, kindOf, ROOT, target } from '../db/_shared/d1.mjs'
import {
  appliedMigrations,
  query,
  tablesOf,
  unknownMigrations,
  wipeSql,
} from '../db/_shared/history.mjs'

// It lives in the first database from before the first drop until the last seed, so a deploy cut
// halfway is noticed by the next one even when every migration is already there.
export const PENDING = 'rebuild_pending'

export function migrateDatabases({ config, env }, io) {
  // Every database is read before any is touched.
  const databases = d1Config(config, env).map((entry) => readDatabase({ entry, env }, io))
  const reasons = databases.flatMap(rebuildReasons)

  if (!reasons.length) {
    for (const database of databases) applyMigrations(database, io)
    return
  }

  for (const reason of reasons) io.log(reason)
  assertNoCustomers(env, io)
  rebuild({ databases, env }, io)
}

function readDatabase({ entry, env }, { wrangler, migrationFiles }) {
  const [db, where, kind] = [entry.database_name, target(env), kindOf(entry)]
  const tables = tablesOf({ db, where }, wrangler)
  const applied = appliedMigrations({ db, where, tables }, wrangler)
  const unknown = unknownMigrations({ applied, known: migrationFiles(kind) })
  return { db, where, kind, tables, unknown }
}

function rebuildReasons({ db, tables, unknown }) {
  const reasons = []
  if (unknown.length)
    reasons.push(`${db}: it has migrations that are not in the repo: ${unknown.join(', ')}.`)
  if (tables.includes(PENDING)) reasons.push(`${db}: an earlier rebuild was cut halfway.`)
  return reasons
}

// Only an explicit `false` allows it: a missing or odd value stops the deploy.
function assertNoCustomers(env, io) {
  const project = parse(io.readFile(join(ROOT, 'project.yaml')))
  if (project?.customers !== false)
    throw new Error(
      `The databases of ${env} need a rebuild, which deletes everything in them, and project.yaml does not say "customers: false". Nothing was deleted or published (ADR-0033).`,
    )
}

function rebuild({ databases, env }, io) {
  io.log(`Rebuilding every database of ${env}: everything in them is deleted.`)
  for (const database of databases) logRows(database, io)

  const [first] = databases
  execute({ ...first, sql: `CREATE TABLE IF NOT EXISTS ${PENDING} (id INTEGER)` }, io)
  for (const database of databases) {
    // Another order of the databases may have left it in one that is not the first now: there it goes.
    const tables = database.tables.filter((table) => database !== first || table !== PENDING)
    if (tables.length) execute({ ...database, sql: wipeSql(tables) }, io)
    applyMigrations(database, io)
  }

  // Example data never reaches production (ADR-0044).
  if (env === 'stg') for (const database of databases) seed(database, io)
  execute({ ...first, sql: `DROP TABLE IF EXISTS ${PENDING}` }, io)
  io.log(`Every database of ${env} is rebuilt.`)
}

// One column per table: D1 allows few terms in a UNION, and up to 100 columns.
function logRows({ db, where, tables }, { log, wrangler }) {
  const counted = tables.filter((table) => table !== PENDING)
  if (!counted.length) return log(`${db}: it had no tables.`)

  const columns = counted.map((table) => `(SELECT COUNT(*) FROM "${table}") AS "${table}"`)
  const [rows] = query({ db, where, sql: `SELECT ${columns.join(', ')}` }, wrangler)
  log(`${db}: rows before the rebuild: ${counted.map((t) => `${t} ${rows[t]}`).join(', ')}.`)
}

const execute = ({ db, where, sql }, { wrangler }) =>
  wrangler(['d1', 'execute', db, ...where, '--command', sql])

const applyMigrations = ({ db, where }, { wrangler }) =>
  wrangler(['d1', 'migrations', 'apply', db, ...where])

function seed({ db, where, kind }, io) {
  for (const file of io.seedFiles(kind)) {
    io.log(`Seeding ${db} with ${file}`)
    io.wrangler(['d1', 'execute', db, ...where, '--file', file])
  }
}
