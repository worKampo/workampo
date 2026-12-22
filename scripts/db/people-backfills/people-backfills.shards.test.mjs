import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadBackfill } from '../backfill/backfill.mjs'
import { AT, databases, MEMBERS, rows, run, USERS } from './people-backfills.test-support.mjs'

// Ticket #455, E6: each company's members reach its shard with the copy of the person, through the
// backfill run by the real backfill script on in-memory SQLite databases built from the real migrations.
// A member is copied only into a shard that holds its company's root unit: a company whose shard batch
// never landed keeps no member there, so its creator completes it on opening it.

// The root unit of each company in `tenantIds`, in shard 1, as company creation writes it.
function withRoots(dbs, tenantIds) {
  for (const id of tenantIds)
    dbs['shard-1-local'].exec(
      `INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES ('${id}', '${id}', NULL, NULL, 'company', '${id}/', '{}', 1, '${AT}', '${AT}', 'u1')`,
    )
  return dbs
}

const shardMembers = (dbs) =>
  rows(dbs['shard-1-local'], 'SELECT id, tenant_id FROM core_members ORDER BY id')

test('E6 a company without its root unit in the shard gets no member there, and a later run copies it once the root is there', async () => {
  const dbs = withRoots(databases(), ['c1'])

  const first = await run(dbs, MEMBERS)

  // c2's shard batch never landed: its member m3 stays out, so the shard holds no half-created company.
  assert.deepEqual(shardMembers(dbs), [
    { id: 'm1', tenant_id: 'c1' },
    { id: 'm2', tenant_id: 'c1' },
  ])
  assert.deepEqual(first, { 'shard-1-local': { batches: 1, rows: 3 } })

  withRoots(dbs, ['c2'])
  await run(dbs, MEMBERS)

  assert.deepEqual(shardMembers(dbs), [
    { id: 'm1', tenant_id: 'c1' },
    { id: 'm2', tenant_id: 'c1' },
    { id: 'm3', tenant_id: 'c2' },
  ])
})

test('E6 a unit below the root does not count as the company being in the shard', async () => {
  const dbs = withRoots(databases(), ['c1'])
  // c2 has only a unit under c1's root, never its own root.
  dbs['shard-1-local'].exec(
    `INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES ('c2', 'c2', 'c1', 'Farm', 'site', 'c1/c2/', '{}', 1, '${AT}', '${AT}', 'u2')`,
  )

  await run(dbs, MEMBERS)

  assert.deepEqual(
    shardMembers(dbs).map(({ id }) => id),
    ['m1', 'm2'],
  )
})

test('E6 the members of a shard reach it with the copy of the person, once', async () => {
  const dbs = withRoots(databases(), ['c1', 'c2'])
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
