import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { backfill, loadBackfill, parseArgs } from './backfill.mjs'
import { ROOT } from './d1.mjs'

// Ticket #455, E6: the accounts and companies created before the change get their code, and each
// company's members reach its shard with the copy of the person, through the backfills of
// packages/db/backfills/ run by the real backfill script on in-memory SQLite databases built from the real
// migrations. Running them again changes nothing. Also the data migration that fills the index
// (`core_memberships`) from the legacy global `core_members`.

const USERS = '2026-12-19-users-alt-key'
const COMPANIES = '2026-12-19-companies-alt-key'
const MEMBERS = '2026-12-19-members-to-shards'
const MIGRATIONS = join(ROOT, 'packages', 'db', 'migrations')
// The last migration of each database before this ticket: the rows of "before the change" go in there.
const BEFORE = { 'global.d1': 21, 'shard.d1': 5 }
const AT = '2026-12-01T00:00:00.000Z'
const LATER = '2026-12-02T00:00:00.000Z'
const ALT_KEY = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/
const ALT_KEY_LITERAL = /^'[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}'$/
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

const migrationFiles = (folder) =>
  readdirSync(join(MIGRATIONS, folder))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()

// Runs the migrations of `folder` whose number is in (after, upTo].
function migrate(db, { folder, after = -1, upTo = Number.POSITIVE_INFINITY }) {
  for (const file of migrationFiles(folder)) {
    const number = Number(file.slice(0, 4))
    if (number > after && number <= upTo)
      db.exec(readFileSync(join(MIGRATIONS, folder, file), 'utf8'))
  }
}

// DB_GLOBAL with the rows of before the change and then this ticket's migrations; shard 1 migrated.
function databases() {
  const { DatabaseSync } = loadSqlite()
  const global = new DatabaseSync(':memory:')
  const shard = new DatabaseSync(':memory:')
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

function io(dbs) {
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

const run = (dbs, name) => backfill(parseArgs([name]), io(dbs))
const rows = (db, sql) =>
  db
    .prepare(sql)
    .all()
    .map((row) => ({ ...row }))
const codes = (db, table) => rows(db, `SELECT id, alt_key FROM ${table} ORDER BY id`)

test('E6 accounts and companies without a code get one, unique, and a second run changes none', async () => {
  const dbs = databases()
  const global = dbs['global-local']
  global.exec("UPDATE core_users SET alt_key = 'BKR-4827' WHERE id = 'u3'")

  await run(dbs, USERS)
  await run(dbs, COMPANIES)

  const users = codes(global, 'core_users')
  const companies = codes(global, 'core_companies')
  for (const { alt_key } of [...users, ...companies]) assert.match(alt_key, ALT_KEY)
  assert.equal(users.find(({ id }) => id === 'u3').alt_key, 'BKR-4827')
  assert.equal(new Set(users.map(({ alt_key }) => alt_key)).size, users.length)
  assert.equal(new Set(companies.map(({ alt_key }) => alt_key)).size, companies.length)

  const again = [await run(dbs, USERS), await run(dbs, COMPANIES)]

  assert.deepEqual(codes(global, 'core_users'), users)
  assert.deepEqual(codes(global, 'core_companies'), companies)
  assert.deepEqual(again, [
    { 'global-local': { batches: 0, rows: 0 } },
    { 'global-local': { batches: 0, rows: 0 } },
  ])
})

test('E6 a code backfill writes only a row still without a code, and never a code another row holds', async () => {
  for (const [name, table] of [
    [USERS, 'core_users'],
    [COMPANIES, 'core_companies'],
  ]) {
    const module = await loadBackfill(name)
    const [statement] = module.apply([{ id: 'x1' }])
    const [code] = statement.match(/'[A-Z]{3}-[0-9]{4}'/) ?? []

    assert.equal(module.database, 'global', name)
    assert.match(statement, new RegExp(`UPDATE \`?${table}\`?`), name)
    assert.match(statement, /alt_key IS NULL/, name)
    assert.match(statement, /NOT EXISTS/, name)
    // The code it sets, and the same code in the check that no other row holds it.
    assert.match(code ?? '', ALT_KEY_LITERAL, name)
    assert.equal(statement.split(code).length - 1, 2, name)
  }
})

test('E6 the members of a shard reach it with the copy of the person, once', async () => {
  const dbs = databases()
  await run(dbs, USERS)
  const shard = dbs['shard-1-local']
  // The person as DB_GLOBAL has them once their code is given: the copy takes the code and the date.
  const users = Object.fromEntries(
    rows(dbs['global-local'], 'SELECT id, alt_key, updated_at FROM core_users').map((u) => [
      u.id,
      u,
    ]),
  )

  await run(dbs, MEMBERS)
  const copied = rows(
    shard,
    'SELECT id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at FROM core_members ORDER BY id',
  )
  await run(dbs, MEMBERS)

  assert.deepEqual(copied, [
    {
      id: 'm1',
      tenant_id: 'c1',
      user_id: 'u1',
      status: 'active',
      name: 'Ana',
      email: 'ana@example.com',
      avatar_key: null,
      alt_key: users.u1.alt_key,
      copied_at: users.u1.updated_at,
    },
    {
      id: 'm2',
      tenant_id: 'c1',
      user_id: 'u2',
      status: 'suspended',
      name: null,
      email: 'bea@example.com',
      avatar_key: null,
      alt_key: users.u2.alt_key,
      copied_at: users.u2.updated_at,
    },
    {
      id: 'm3',
      tenant_id: 'c2',
      user_id: 'u2',
      status: 'active',
      name: null,
      email: 'bea@example.com',
      avatar_key: null,
      alt_key: users.u2.alt_key,
      copied_at: users.u2.updated_at,
    },
  ])
  assert.deepEqual(rows(shard, 'SELECT COUNT(*) AS n FROM core_members'), [{ n: 3 }])
})

test('E6 the members backfill reads DB_GLOBAL and writes each shard', async () => {
  const module = await loadBackfill(MEMBERS)

  assert.equal(module.database, 'shard')
  assert.equal(module.source, 'global')
  assert.match(module.select(10, 'NULL', 'DB_SHARD_1'), /'DB_SHARD_1'/)
  assert.match(
    module.apply([{ id: 'm1', tenant_id: 'c1', user_id: 'u1' }]).join(';'),
    /ON CONFLICT/,
  )
})

test('E6 the index is filled from the legacy members by a migration that can run again', () => {
  const dbs = databases()
  const global = dbs['global-local']
  const index = () =>
    rows(
      global,
      'SELECT id, tenant_id, user_id, status, main_role FROM core_memberships ORDER BY id',
    )
  const legacy = rows(global, 'SELECT id, tenant_id, user_id, status FROM core_members ORDER BY id')

  assert.deepEqual(
    index(),
    legacy.map((row) => ({ ...row, main_role: null })),
  )
  const copy = migrationFiles('global.d1').find((file) => {
    const sql = readFileSync(join(MIGRATIONS, 'global.d1', file), 'utf8')
    return /INSERT INTO `?core_memberships`?/.test(sql) && /FROM `?core_members`?/.test(sql)
  })
  assert.ok(copy, 'a migration copies core_members into core_memberships')
  global.exec(readFileSync(join(MIGRATIONS, 'global.d1', copy), 'utf8'))
  assert.equal(index().length, legacy.length)
})

// The deploy window: a company the version before this one creates after the data migration ran has its
// legacy member only. A backfill copies it into the index as the migration does, and nothing else.
const MEMBERSHIPS = '2026-12-19-members-to-memberships'

test('E6 a legacy member missing from the index is copied into it, once, leaving the others as they are', async () => {
  const dbs = databases()
  const global = dbs['global-local']
  global.exec(`
    INSERT INTO core_companies (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES
      ('c4', 'late', 'Late', 'shard-1', 'active', '${AT}', '${AT}', 'u1');
    INSERT INTO core_members (id, tenant_id, user_id, status, created_at, updated_at, updated_by) VALUES
      ('m5', 'c4', 'u1', 'active', '${AT}', '${LATER}', 'u1');
    UPDATE core_memberships SET main_role = 'owner', status = 'suspended' WHERE id = 'm1';
  `)
  const index = () =>
    rows(
      global,
      'SELECT id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by FROM core_memberships ORDER BY id',
    )
  const before = index()

  const first = await run(dbs, MEMBERSHIPS)
  const after = index()
  const again = await run(dbs, MEMBERSHIPS)

  assert.deepEqual(after, [
    ...before,
    {
      id: 'm5',
      tenant_id: 'c4',
      user_id: 'u1',
      status: 'active',
      main_role: null,
      created_at: AT,
      updated_at: LATER,
      updated_by: 'u1',
    },
  ])
  assert.deepEqual(first, { 'global-local': { batches: 1, rows: 1 } })
  assert.deepEqual(index(), after)
  assert.deepEqual(again, { 'global-local': { batches: 0, rows: 0 } })
})

test('E6 the index backfill reads and writes DB_GLOBAL, and never overwrites a membership', async () => {
  const module = await loadBackfill(MEMBERSHIPS)
  const [statement] = module.apply([
    { id: "m'1", tenant_id: 'c1', user_id: 'u1', status: 'active' },
  ])

  assert.equal(module.database, 'global')
  assert.equal(module.source ?? 'global', 'global')
  assert.match(statement, /INSERT INTO `?core_memberships`?/)
  assert.match(statement, /'m''1'/)
  assert.match(statement, /ON CONFLICT DO NOTHING/)
})

// The backfills run under plain Node and cannot import the module's `#domain`: each code backfill
// exports its copy of `newAltKey(randomInt?)`, held to the contract of the domain rule
// (modules/_core/src/domain/_shared/alt-key.test.ts).
for (const name of [USERS, COMPANIES])
  test(`E6 the generator of ${name} follows the domain rule`, async () => {
    const { newAltKey } = await loadBackfill(name)
    const maxes = []
    const numbers = [0, 1, 2, 3, 4, 5, 6]
    const scripted = (max) => {
      maxes.push(max)
      return numbers.shift()
    }

    assert.equal(newAltKey(scripted), 'BCD-3456')
    assert.deepEqual(maxes, [20, 20, 20, 10, 10, 10, 10])
    assert.equal(newAltKey(() => 0).slice(0, 3), 'BBB')
    const drawn = Array.from({ length: 500 }, () => newAltKey())
    for (const code of drawn) assert.match(code, ALT_KEY)
    assert.equal(new Set(drawn.map((code) => code[0])).size, 20)
  })

// The index's main role is the strongest role a member holds on the company's root unit (owner, admin,
// member, viewer), read from each shard's core_assignments and written in DB_GLOBAL where still empty.
const MAIN_ROLE = '2026-12-19-memberships-main-role'

function withAccesses(dbs) {
  dbs['global-local'].exec("UPDATE core_memberships SET main_role = 'member' WHERE id = 'm3'")
  dbs['shard-1-local'].exec(`
    INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES
      ('c1', 'c1', NULL, NULL, 'company', 'c1/', '{}', 1, '${AT}', '${AT}', 'u1'),
      ('c1-farm', 'c1', 'c1', 'Farm', 'site', 'c1/c1-farm/', '{}', 1, '${AT}', '${AT}', 'u1'),
      ('c2', 'c2', NULL, NULL, 'company', 'c2/', '{}', 1, '${AT}', '${AT}', 'u2');
    INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES
      ('a1', 'c1', 'm1', 'member', 'c1', '${AT}'),
      ('a2', 'c1', 'm1', 'owner', 'c1', '${AT}'),
      ('a3', 'c1', 'm2', 'viewer', 'c1', '${AT}'),
      ('a4', 'c1', 'm2', 'admin', 'c1-farm', '${AT}'),
      ('a5', 'c2', 'm3', 'admin', 'c2', '${AT}');
  `)
  return dbs
}

const mainRoles = (db) => rows(db, 'SELECT id, main_role FROM core_memberships ORDER BY id')

test('E6 each membership takes the strongest role on the root unit, where it has none', async () => {
  const dbs = withAccesses(databases())

  await run(dbs, MAIN_ROLE)

  // m2's admin is on a unit below the root; m3 had its role already; m4's company is on another shard.
  assert.deepEqual(mainRoles(dbs['global-local']), [
    { id: 'm1', main_role: 'owner' },
    { id: 'm2', main_role: 'viewer' },
    { id: 'm3', main_role: 'member' },
    { id: 'm4', main_role: null },
  ])
})

test('E6 the main role backfill changes nothing the second time', async () => {
  const dbs = withAccesses(databases())
  await run(dbs, MAIN_ROLE)
  const first = mainRoles(dbs['global-local'])
  dbs['shard-1-local'].exec("DELETE FROM core_assignments WHERE id = 'a2'")

  await run(dbs, MAIN_ROLE)

  assert.deepEqual(mainRoles(dbs['global-local']), first)
})

test('E6 the main role backfill reads each shard and writes DB_GLOBAL', async () => {
  const module = await loadBackfill(MAIN_ROLE)

  assert.equal(module.database, 'global')
  assert.equal(module.source, 'shard')
  assert.match(module.select(10, 'NULL', 'DB_SHARD_1'), /core_assignments/)
  const [statement] = module.apply([{ id: 'm1', tenant_id: 'c1', main_role: 'owner' }])
  assert.match(statement, /UPDATE `?core_memberships`?/)
  assert.match(statement, /main_role IS NULL/)
})

test('E6 the main role backfill writes a membership only in the company the shard read it from', async () => {
  const module = await loadBackfill(MAIN_ROLE)
  const dbs = withAccesses(databases())
  const [row] = rows(dbs['shard-1-local'], module.select(10, 'NULL', 'DB_SHARD_1'))
  const [statement] = module.apply([{ id: "m'1", tenant_id: "c'1", main_role: 'owner' }])

  assert.deepEqual(row, { id: 'm1', tenant_id: 'c1', main_role: 'owner' })
  assert.match(statement, /tenant_id = 'c''1'/)
  // m1 belongs to c1: a row of the shard that names another company writes nothing.
  dbs['global-local'].exec(module.apply([{ id: 'm1', tenant_id: 'c2', main_role: 'owner' }])[0])
  assert.equal(mainRoles(dbs['global-local'])[0].main_role, null)
})
