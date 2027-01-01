import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { migrateDatabases, PENDING } from './deploy.databases.mjs'

const CONFIG = JSON.stringify({
  env: Object.fromEntries(
    ['stg', 'prod'].map((env) => [
      env,
      {
        d1_databases: [
          { binding: 'DB_GLOBAL', database_name: `global-${env}` },
          { binding: 'DB_SHARD_1', database_name: `shard-1-${env}` },
        ],
      },
    ]),
  ),
})
const OLD = {
  global: {
    '0000_users.sql': 'CREATE TABLE users (id TEXT PRIMARY KEY)',
    '0001_sessions.sql': 'CREATE TABLE sessions (user_id TEXT NOT NULL REFERENCES users(id))',
  },
  shard: { '0000_units.sql': 'CREATE TABLE units (id TEXT PRIMARY KEY)' },
}
// The same tables written again: applied over the old ones, they fail with "already exists".
const CLEAN = {
  global: { '0000_user_and_session.sql': `${Object.values(OLD.global).join(';')}` },
  shard: { '0000_units.sql': OLD.shard['0000_units.sql'] },
}
// As every seed, they change nothing the second time (docs/procedures/seeds.md).
const SEEDS = {
  global: { 'g.sql': "INSERT INTO users VALUES ('seed') ON CONFLICT DO NOTHING" },
  shard: { 's.sql': "INSERT INTO units VALUES ('seed') ON CONFLICT DO NOTHING" },
}

// Real SQLite behind the arguments wrangler receives. `failOn` makes the first call with it throw.
function environment(env = 'stg') {
  const names = { global: `global-${env}`, shard: `shard-1-${env}` }
  const databases = Object.fromEntries(
    Object.values(names).map((name) => [name, new DatabaseSync(':memory:')]),
  )

  // `twice` runs each command again, as the deploy does when the answer of the first one was lost.
  function run({ migrations, customers = 'customers: false', failOn, twice }) {
    const [calls, logs] = [[], []]
    const apply = (db, kind) => {
      db.exec('CREATE TABLE IF NOT EXISTS d1_migrations (name TEXT)')
      const applied = db.prepare('SELECT name FROM d1_migrations').all()
      for (const [name, sql] of Object.entries(migrations[kind])) {
        if (applied.some((row) => row.name === name)) continue
        db.exec(sql)
        db.prepare('INSERT INTO d1_migrations VALUES (?)').run(name)
      }
    }
    const wrangler = (args) => {
      const line = args.join(' ')
      assert.ok(line.includes(`--env ${env} --remote`), line)
      calls.push(line)
      if (failOn && line.includes(failOn)) throw new Error(`cut at ${failOn}`)
      const db = databases[args[1] === 'migrations' ? args[3] : args[2]]
      if (args[1] === 'migrations')
        return apply(db, args[3].startsWith('global') ? 'global' : 'shard')
      if (args.includes('--file'))
        return db.exec(SEEDS[args.at(-1)[0] === 'g' ? 'global' : 'shard'][args.at(-1)])
      if (args.includes('--json'))
        return JSON.stringify([{ results: db.prepare(args.at(-1)).all() }])
      // D1 runs the statements of one command in a transaction.
      return db.exec(`BEGIN; ${args.at(-1)}; COMMIT`)
    }
    const io = {
      wrangler: (args) => {
        if (twice) wrangler(args)
        return wrangler(args)
      },
      log: (line) => logs.push(line),
      readFile: () => customers,
      migrationFiles: (kind) => Object.keys(migrations[kind]),
      seedFiles: (kind) => Object.keys(SEEDS[kind]),
    }
    let error
    try {
      migrateDatabases({ config: CONFIG, env }, io)
    } catch (thrown) {
      error = thrown
    }
    const writes = calls.filter((line) => !line.includes('--json'))
    return { error, writes, log: logs.join('\n') }
  }

  const rows = (kind, table) =>
    databases[names[kind]]
      .prepare(`SELECT * FROM ${table}`)
      .all()
      .map((row) => Object.values(row)[0])

  return { run, rows, exec: (kind, sql) => databases[names[kind]].exec(sql) }
}

function withOldHistory(env) {
  const target = environment(env)
  assert.equal(target.run({ migrations: OLD }).error, undefined)
  target.exec('global', "INSERT INTO users VALUES ('ana'), ('leo')")
  target.exec('global', "INSERT INTO sessions VALUES ('ana')")
  target.exec('shard', "INSERT INTO units VALUES ('north')")
  return target
}

const isRebuilt = (target) => {
  assert.deepEqual(target.rows('global', 'd1_migrations'), Object.keys(CLEAN.global))
  assert.deepEqual(target.rows('shard', 'd1_migrations'), Object.keys(CLEAN.shard))
  assert.throws(() => target.rows('global', PENDING), /no such table/)
}

test('E1 staging with the old history is rebuilt with its seeds, and the log has the rows', () => {
  const stg = withOldHistory('stg')

  const { error, log } = stg.run({ migrations: CLEAN })

  assert.equal(error, undefined)
  isRebuilt(stg)
  assert.deepEqual(stg.rows('global', 'users'), ['seed'])
  // The shard's own history had nothing wrong: one database rebuilt means all of them.
  assert.deepEqual(stg.rows('shard', 'units'), ['seed'])
  assert.match(log, /global-stg: .*0000_users\.sql, 0001_sessions\.sql/)
  assert.match(log, /global-stg: rows before the rebuild: .*users 2, sessions 1/)
  assert.match(log, /shard-1-stg: rows before the rebuild: .*units 1/)
})

test('E2 with only new migrations missing, they are applied and nothing is deleted', () => {
  const stg = withOldHistory('stg')
  const added = { ...OLD.global, '0002_roles.sql': 'CREATE TABLE roles (id TEXT)' }

  const { error, writes } = stg.run({ migrations: { ...OLD, global: added }, customers: '' })

  assert.equal(error, undefined)
  assert.deepEqual(stg.rows('global', 'users'), ['ana', 'leo'])
  assert.deepEqual(stg.rows('global', 'roles'), [])
  assert.ok(writes.every((line) => line.startsWith('d1 migrations apply')))
})

test('E3 with customers, or without saying so, it stops before writing anything', () => {
  for (const customers of ['customers: true', '', 'customers: "false"', 'customers:']) {
    const prod = withOldHistory('prod')

    const { error, writes } = prod.run({ migrations: CLEAN, customers })

    assert.match(error.message, /customers/)
    assert.deepEqual(writes, [])
    assert.deepEqual(prod.rows('global', 'users'), ['ana', 'leo'])
  }
})

test('E4 production without customers is rebuilt, with no seeds', () => {
  const prod = withOldHistory('prod')

  const { error, writes } = prod.run({ migrations: CLEAN })

  assert.equal(error, undefined)
  isRebuilt(prod)
  assert.deepEqual(prod.rows('global', 'users'), [])
  assert.deepEqual(prod.rows('shard', 'units'), [])
  assert.ok(!writes.some((line) => line.includes('--file')))
})

test('E5 a rebuild cut at any point is finished by the next deploy', () => {
  for (const failOn of [
    'DROP TABLE IF EXISTS "users"',
    'migrations apply global-stg',
    'DROP TABLE IF EXISTS "units"',
    'migrations apply shard-1-stg',
    '--file g.sql',
    '--file s.sql',
    `DROP TABLE IF EXISTS ${PENDING}`,
  ]) {
    const stg = withOldHistory('stg')
    assert.match(stg.run({ migrations: CLEAN, failOn }).error.message, /cut at/, failOn)

    const { error } = stg.run({ migrations: CLEAN })

    assert.equal(error, undefined, failOn)
    isRebuilt(stg)
    assert.deepEqual(stg.rows('global', 'users'), ['seed'], failOn)
    assert.deepEqual(stg.rows('shard', 'units'), ['seed'], failOn)
  }
})

test('a rebuild is the same when every command runs twice, its first answer lost', () => {
  const stg = withOldHistory('stg')

  assert.equal(stg.run({ migrations: CLEAN, twice: true }).error, undefined)

  isRebuilt(stg)
  assert.deepEqual(stg.rows('global', 'users'), ['seed'])
  assert.deepEqual(stg.rows('shard', 'units'), ['seed'])
})

test('a cut rebuild noted in another database is finished once, not on every deploy', () => {
  const stg = withOldHistory('stg')
  // The databases were in another order when it was cut.
  stg.exec('shard', `CREATE TABLE ${PENDING} (id INTEGER)`)

  assert.equal(stg.run({ migrations: CLEAN }).error, undefined)

  isRebuilt(stg)
  assert.throws(() => stg.rows('shard', PENDING), /no such table/)
  const { writes } = stg.run({ migrations: CLEAN })
  assert.ok(writes.every((line) => line.startsWith('d1 migrations apply')))
})

test('a new environment only gets its migrations', () => {
  const stg = environment('stg')

  const { error, writes } = stg.run({ migrations: CLEAN, customers: '' })

  assert.equal(error, undefined)
  assert.equal(writes.length, 2)
  assert.deepEqual(stg.rows('global', 'users'), [])
})
