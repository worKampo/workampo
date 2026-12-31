import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deleteOldData } from './local-data.mjs'

// `applied`: the migrations of each local database; without the record table, undefined.
function fakeIo({ applied = {}, customers = 'customers: false', exists = true } = {}) {
  const [removed, logs, calls] = [[], [], []]
  const io = {
    wrangler: (args) => {
      calls.push(args)
      assert.deepEqual(args.slice(3, 6), ['--local', '--persist-to', 'data'])
      const names = applied[args[2]]
      const tables = names ? ['d1_migrations'] : []
      const results = args.at(-1).includes('sqlite_master') ? tables : names
      return JSON.stringify([{ results: results.map((name) => ({ name })) }])
    },
    migrationFiles: (kind) => (kind === 'global' ? ['0000_a.sql', '0001_b.sql'] : ['0000_u.sql']),
    readProject: () => customers,
    exists: () => exists,
    remove: (dir) => removed.push(dir),
    log: (line) => logs.push(line),
  }
  return { io, removed, logs, calls }
}
const OLD = { 'global-local': ['0000_a.sql'], 'shard-1-local': ['0000_x.sql', '0001_y.sql'] }

test('data of another history is deleted, and one line says so', () => {
  const { io, removed, logs } = fakeIo({ applied: OLD })

  deleteOldData({ persist: 'data' }, io)

  assert.deepEqual(removed, ['data'])
  assert.deepEqual(logs, [
    'Los datos locales son de otro código (0000_x.sql y 1 más): se rehacen desde cero.',
  ])
})

test('data up to date, behind, or with no migrations yet is kept in silence', () => {
  for (const applied of [
    { 'global-local': ['0000_a.sql', '0001_b.sql'], 'shard-1-local': ['0000_u.sql'] },
    { 'global-local': ['0000_a.sql'] },
    {},
  ]) {
    const { io, removed, logs } = fakeIo({ applied })

    deleteOldData({ persist: 'data' }, io)

    assert.deepEqual([removed, logs], [[], []])
  }
})

test('data cut halfway is deleted without reading it, and no data is nothing to do', () => {
  const halfway = fakeIo()
  deleteOldData({ persist: 'data', isHalfway: true }, halfway.io)
  assert.deepEqual([halfway.removed, halfway.calls], [['data'], []])

  const none = fakeIo({ exists: false })
  deleteOldData({ persist: 'data' }, none.io)
  assert.deepEqual([none.removed, none.calls], [[], []])
})

test('with customers, or without saying so, it is kept and says how to start again', () => {
  for (const customers of ['customers: true', '', 'customers: "false"']) {
    const { io, removed } = fakeIo({ applied: OLD, customers })

    assert.throws(
      () => deleteOldData({ persist: 'data', byHand: 'pnpm dev --fresh' }, io),
      /pnpm dev --fresh/,
    )
    assert.deepEqual(removed, [])
  }
})
