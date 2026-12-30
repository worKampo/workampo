import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { backfill, loadBackfill, parseArgs } from '../backfill/backfill.mjs'
import {
  ALT_KEY,
  ALT_KEY_LITERAL,
  AT,
  COMPANIES,
  codes,
  databases,
  io,
  LATER,
  MIGRATIONS,
  migrationFiles,
  rows,
  run,
  USERS,
} from './people-backfills.test-support.mjs'

// Ticket #455, E6: the accounts and companies created before the change get their code, and each
// company's members reach its shard with the copy of the person, through the backfills of
// packages/db/backfills/ run by the real backfill script on in-memory SQLite databases built from the real
// migrations. Running them again changes nothing. Also the data migration that fills the index
// (`core_user_membership`) from the legacy global `core_members`.

test('E6 accounts and companies without a code get one, unique, and a second run changes none', async () => {
  const dbs = databases()
  const global = dbs['global-local']
  global.exec("UPDATE core_user SET alt_key = 'BKR-4827' WHERE id = 'u3'")

  await run(dbs, USERS)
  await run(dbs, COMPANIES)

  const users = codes(global, 'core_user')
  const companies = codes(global, 'core_companies')
  for (const { alt_key } of [...users, ...companies]) assert.match(alt_key, ALT_KEY)
  assert.equal(users.find(({ id }) => id === 'u3').alt_key, 'BKR-4827')
  assert.equal(new Set(users.map(({ alt_key }) => alt_key)).size, users.length)
  assert.equal(new Set(companies.map(({ alt_key }) => alt_key)).size, companies.length)

  const again = [await run(dbs, USERS), await run(dbs, COMPANIES)]

  assert.deepEqual(codes(global, 'core_user'), users)
  assert.deepEqual(codes(global, 'core_companies'), companies)
  assert.deepEqual(again, [
    { 'global-local': { batches: 0, rows: 0 } },
    { 'global-local': { batches: 0, rows: 0 } },
  ])
})

test('E6 a code backfill writes only a row still without a code, and never a code another row holds', async () => {
  for (const [name, table] of [
    [USERS, 'core_user'],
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

// Rows that already hold some of the codes a batch draws, as another writer could add them between the
// draw and the write: `hold(codes)` decides which of the batch's codes are taken.
const HOLDERS = {
  core_user: (code, n) =>
    `INSERT INTO core_user (id, email, alt_key, created_at, updated_at) VALUES ('h${n}', 'h${n}@example.com', '${code}', '${AT}', '${AT}')`,
  core_companies: (code, n) =>
    `INSERT INTO core_companies (id, slug, name, shard_id, status, alt_key, created_at, updated_at, updated_by) VALUES ('h${n}', 'h${n}', 'H', 'shard-1', 'active', '${code}', '${AT}', '${AT}', 'u1')`,
}

function runHolding(dbs, { name, table, hold }) {
  const base = io(dbs)
  let held = []
  const wrangler = (args) => {
    if (!args.includes('--json') && !held.length) {
      const drawn = [...new Set(args.at(-1).match(/'[A-Z]{3}-[0-9]{4}'/g) ?? [])]
      held = hold(drawn.map((literal) => literal.slice(1, -1)))
      for (const [n, code] of held.entries()) dbs['global-local'].exec(HOLDERS[table](code, n))
    }
    return base.wrangler(args)
  }
  return { run: backfill(parseArgs([name]), { ...base, wrangler }), held: () => held }
}

const CODE_TABLES = [
  [USERS, 'core_user', ['u1', 'u2', 'u3']],
  [COMPANIES, 'core_companies', ['c1', 'c2', 'c3']],
]

test('E6 a code another row took meanwhile is drawn again in the same run, and the row gets another one', async () => {
  for (const [name, table, ids] of CODE_TABLES) {
    const dbs = databases()
    // The first code drawn for the first row is taken before the batch is written.
    const { run: running, held } = runHolding(dbs, {
      name,
      table,
      hold: (drawn) => drawn.slice(0, 1),
    })

    await running

    const given = codes(dbs['global-local'], table).filter(({ id }) => ids.includes(id))
    for (const { alt_key } of given) assert.match(alt_key ?? '', ALT_KEY, name)
    assert.equal(new Set(given.map(({ alt_key }) => alt_key)).size, ids.length, name)
    assert.ok(!given.some(({ alt_key }) => held().includes(alt_key)), name)
  }
})

test('E6 a code backfill fails, and leaves the row without a code, when every code drawn for it is taken', async () => {
  for (const [name, table, ids] of CODE_TABLES) {
    const dbs = databases()
    const { run: running } = runHolding(dbs, { name, table, hold: (drawn) => drawn })

    await assert.rejects(running, undefined, name)

    const left = codes(dbs['global-local'], table).filter(({ id }) => ids.includes(id))
    assert.ok(
      left.every(({ alt_key }) => alt_key === null),
      name,
    )
  }
})

test('E6 the index is filled from the legacy members by a migration that can run again', () => {
  const dbs = databases()
  const global = dbs['global-local']
  const index = () =>
    rows(
      global,
      'SELECT id, tenant_id, user_id, status, main_role FROM core_user_membership ORDER BY id',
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
  assert.ok(copy, 'a migration copies core_members into the index')
  // The migration names the index as it was then; a later one renamed it (ticket #765).
  const sql = readFileSync(join(MIGRATIONS, 'global.d1', copy), 'utf8')
  global.exec(sql.replaceAll('core_memberships', 'core_user_membership'))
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
    UPDATE core_user_membership SET main_role = 'owner', status = 'suspended' WHERE id = 'm1';
  `)
  const index = () =>
    rows(
      global,
      'SELECT id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by FROM core_user_membership ORDER BY id',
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
  assert.match(statement, /INSERT INTO `?core_user_membership`?/)
  assert.match(statement, /'m''1'/)
  assert.match(statement, /ON CONFLICT DO NOTHING/)
})

// The backfills run under plain Node and cannot import the module's `#domain`: each code backfill
// exports its copy of `newAltKey(randomInt?)`, held to the contract of the domain rule
// (modules/_core/src/domain/_shared/alt-key/alt-key.test.ts).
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
// member, viewer), read from each shard's core_assignments and written in DB_GLOBAL where still empty. One access
// per person and unit (#591): a member's roles differ only between units.
const MAIN_ROLE = '2026-12-19-memberships-main-role'

function withAccesses(dbs) {
  dbs['global-local'].exec("UPDATE core_user_membership SET main_role = 'member' WHERE id = 'm3'")
  dbs['shard-1-local'].exec(`
    INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES
      ('c1', 'c1', NULL, NULL, 'company', 'c1/', '{}', 1, '${AT}', '${AT}', 'u1'),
      ('c1-farm', 'c1', 'c1', 'Farm', 'site', 'c1/c1-farm/', '{}', 1, '${AT}', '${AT}', 'u1'),
      ('c2', 'c2', NULL, NULL, 'company', 'c2/', '{}', 1, '${AT}', '${AT}', 'u2');
    INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES
      ('a2', 'c1', 'm1', 'owner', 'c1', '${AT}'),
      ('a3', 'c1', 'm2', 'viewer', 'c1', '${AT}'),
      ('a4', 'c1', 'm2', 'admin', 'c1-farm', '${AT}'),
      ('a5', 'c2', 'm3', 'admin', 'c2', '${AT}');
  `)
  return dbs
}

const mainRoles = (db) => rows(db, 'SELECT id, main_role FROM core_user_membership ORDER BY id')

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
  assert.match(statement, /UPDATE `?core_user_membership`?/)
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
