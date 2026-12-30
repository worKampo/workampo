import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from '../_shared/d1.mjs'
import { backfill, loadBackfill, parseArgs } from '../backfill/backfill.mjs'

// The databases and the runner of the people backfills' tests: in-memory SQLite databases built from the
// real migrations, with the rows of before the change, and the real backfill script on them.

export const USERS = '2026-12-19-users-alt-key'
export const COMPANIES = '2026-12-19-companies-alt-key'
export const MEMBERS = '2026-12-19-members-to-shards'
export const MIGRATIONS = join(ROOT, 'packages', 'db', 'migrations')
// The last migration of each database before this ticket: the rows of "before the change" go in there.
const BEFORE = { 'global.d1': 21, 'shard.d1': 5 }
export const AT = '2026-12-01T00:00:00.000Z'
export const LATER = '2026-12-02T00:00:00.000Z'
export const ALT_KEY = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/
export const ALT_KEY_LITERAL = /^'[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}'$/
const CONFIG = `{
  "d1_databases": [
    { "binding": "DB_GLOBAL", "database_name": "global-local" },
    { "binding": "DB_SHARD_1", "database_name": "shard-1-local" }
  ]
}`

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

export const migrationFiles = (folder) =>
  readdirSync(join(MIGRATIONS, folder))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()

// Runs the migrations of `folder` whose number is in (after, upTo].
export function migrate(db, { folder, after = -1, upTo = Number.POSITIVE_INFINITY }) {
  for (const file of migrationFiles(folder)) {
    const number = Number(file.slice(0, 4))
    if (number > after && number <= upTo)
      db.exec(readFileSync(join(MIGRATIONS, folder, file), 'utf8'))
  }
}

export function emptyDatabase() {
  const { DatabaseSync } = loadSqlite()

  return new DatabaseSync(':memory:')
}

// DB_GLOBAL with the rows of before the change and then this ticket's migrations; shard 1 migrated.
export function databases() {
  const global = emptyDatabase()
  const shard = emptyDatabase()
  migrate(global, { folder: 'global.d1', upTo: BEFORE['global.d1'] })
  global.exec(`
    INSERT INTO core_shards (id, engine, binding_name, created_at) VALUES ('shard-2', 'd1', 'DB_SHARD_2', '${AT}');
    INSERT INTO core_users (id, email, name, created_at, updated_at) VALUES
      ('u1', 'ana@example.com', 'Ana', '${AT}', '${LATER}'),
      ('u2', 'bea@example.com', NULL, '${AT}', '${AT}'),
      ('u3', 'carla@example.com', 'Carla Núñez', '${AT}', '${AT}');
    INSERT INTO core_companies (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES
      ('c1', 'northwind', 'Northwind', 'shard-1', 'active', '${AT}', '${AT}', 'u1'),
      ('c2', 'sol-bakery', 'Sol Bakery', 'shard-1', 'trialing', '${AT}', '${AT}', 'u2'),
      ('c3', 'far-away', 'Far Away', 'shard-2', 'active', '${AT}', '${AT}', 'u3');
    INSERT INTO core_members (id, tenant_id, user_id, status, created_at, updated_at, updated_by) VALUES
      ('m1', 'c1', 'u1', 'active', '${AT}', '${AT}', 'u1'),
      ('m2', 'c1', 'u2', 'suspended', '${AT}', '${AT}', 'u1'),
      ('m3', 'c2', 'u2', 'active', '${AT}', '${AT}', 'u2'),
      ('m4', 'c3', 'u3', 'active', '${AT}', '${AT}', 'u3');
  `)
  migrate(global, { folder: 'global.d1', after: BEFORE['global.d1'] })
  migrate(shard, { folder: 'shard.d1' })

  return { 'global-local': global, 'shard-1-local': shard }
}

export function io(dbs) {
  return {
    env: {},
    log: () => {},
    readConfig: () => CONFIG,
    load: (name) => loadBackfill(name),
    wrangler: (args) => {
      const db = dbs[args[2]]
      const sql = args.at(-1)
      if (args.includes('--json')) return JSON.stringify([{ results: db.prepare(sql).all() }])
      db.exec(sql)
      return ''
    },
  }
}

export const run = (dbs, name) => backfill(parseArgs([name]), io(dbs))
export const rows = (db, sql) =>
  db
    .prepare(sql)
    .all()
    .map((row) => ({ ...row }))
export const codes = (db, table) => rows(db, `SELECT id, alt_key FROM ${table} ORDER BY id`)
