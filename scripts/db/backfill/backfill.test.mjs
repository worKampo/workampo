import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { backfill, loadBackfill, parseArgs } from './backfill.mjs'

const FIXTURES = fileURLToPath(new URL('../fixtures/', import.meta.url))
const ROWS = ['01', '02', '03', '04', '05'].map((id) => ({ id, email: `User${id}@Example.com` }))
const CONFIG = `{
  "d1_databases": [
    { "binding": "DB_GLOBAL", "database_name": "global-local" },
    { "binding": "DB_SHARD_1", "database_name": "shard-1-local" }
  ],
  "env": { "stg": { "d1_databases": [{ "binding": "DB_SHARD_1", "database_name": "shard-1-stg" }] } }
}`

// A fake D1 that answers the fixture's select by reading its cursor and limit.
function fakeIo(env = {}, config = CONFIG) {
  const calls = []
  return {
    calls,
    io: {
      env,
      log: () => {},
      readConfig: () => config,
      load: (name) => loadBackfill(name, FIXTURES),
      wrangler: (args) => {
        calls.push(args)
        const sql = args.at(-1)
        if (!args.includes('--json')) return ''
        const after = sql.match(/id > '(\w+)'/)?.[1] ?? ''
        const limit = Number(sql.match(/LIMIT (\d+)/)[1])
        return JSON.stringify([{ results: ROWS.filter((row) => row.id > after).slice(0, limit) }])
      },
    },
  }
}

const updates = (calls) => calls.filter((args) => !args.includes('--json'))

test('runs in batches until the rows run out', async () => {
  const { io, calls } = fakeIo()
  const summary = await backfill(parseArgs(['example-backfill', '--batch', '2']), io)
  assert.deepEqual(summary, { 'shard-1-local': { batches: 3, rows: 5 } })
  assert.equal(updates(calls).length, 3)
  for (const args of calls) assert.deepEqual(args.slice(2, 4), ['shard-1-local', '--local'])
  assert.match(updates(calls)[0].at(-1), /'user01@example.com' WHERE id = '01'/)
})

test('resumes after a cursor', async () => {
  const { io, calls } = fakeIo()
  const summary = await backfill(
    parseArgs(['example-backfill', '--batch', '2', '--after', '03']),
    io,
  )
  assert.deepEqual(summary['shard-1-local'], { batches: 1, rows: 2 })
  assert.match(updates(calls)[0].at(-1), /WHERE id = '04'[\s\S]*WHERE id = '05'/)
})

test('a dry run selects but writes nothing', async () => {
  const { io, calls } = fakeIo()
  await backfill(parseArgs(['example-backfill', '--dry-run']), io)
  assert.deepEqual(updates(calls), [])
})

test('refuses remote environments outside GitHub Actions', async () => {
  for (const env of ['stg', 'prod']) {
    const { io, calls } = fakeIo()
    await assert.rejects(
      backfill(parseArgs(['example-backfill', '--env', env]), io),
      /GitHub Actions/,
    )
    assert.deepEqual(calls, [])
  }
  const { io, calls } = fakeIo({ GITHUB_ACTIONS: 'true' })
  await backfill(parseArgs(['example-backfill', '--env', 'stg']), io)
  assert.deepEqual(calls[0].slice(2, 6), ['shard-1-stg', '--env', 'stg', '--remote'])
})

test('rejects bad arguments and names', async () => {
  for (const argv of [
    [],
    ['../escape'],
    ['x', '--env', 'dev'],
    ['x', '--batch', '0'],
    ['x', '--remote'],
  ])
    assert.throws(() => parseArgs(argv))
  await assert.rejects(loadBackfill('missing', FIXTURES), /No backfill/)
})

// Ticket #455 (E6): a backfill may read one database and write another. `source` ('global' or 'shard')
// names where `select` runs; `database` still names the targets, where `apply` runs. `select` runs once
// per target, with the target's binding name as its third argument.

const TWO_SHARDS = `{
  "d1_databases": [
    { "binding": "DB_GLOBAL", "database_name": "global-local" },
    { "binding": "DB_SHARD_1", "database_name": "shard-1-local" },
    { "binding": "DB_SHARD_2", "database_name": "shard-2-local" }
  ],
  "env": {
    "stg": {
      "d1_databases": [
        { "binding": "DB_GLOBAL", "database_name": "global-stg" },
        { "binding": "DB_SHARD_1", "database_name": "shard-1-stg" }
      ]
    }
  }
}`

const selects = (calls) => calls.filter((args) => args.includes('--json'))

test('E6 a backfill with source global selects on DB_GLOBAL and applies on each shard', async () => {
  const { io, calls } = fakeIo({}, TWO_SHARDS)

  const summary = await backfill(parseArgs(['cross-database-backfill', '--batch', '10']), io)

  assert.deepEqual(summary, {
    'shard-1-local': { batches: 1, rows: 5 },
    'shard-2-local': { batches: 1, rows: 5 },
  })
  assert.deepEqual(
    selects(calls).map((args) => args[2]),
    ['global-local', 'global-local'],
  )
  assert.deepEqual(
    updates(calls).map((args) => args[2]),
    ['shard-1-local', 'shard-2-local'],
  )
})

test("E6 each select gets its target's binding name as the third argument", async () => {
  const { io, calls } = fakeIo({}, TWO_SHARDS)

  await backfill(parseArgs(['cross-database-backfill', '--batch', '10']), io)

  const [first, second] = selects(calls).map((args) => args.at(-1))
  assert.match(first, /binding_name = 'DB_SHARD_1'/)
  assert.match(second, /binding_name = 'DB_SHARD_2'/)
  assert.match(updates(calls)[0].at(-1), /INSERT INTO core_member\b/)
})

test('E6 a cross-database backfill keeps its cursor per target and runs in batches', async () => {
  const { io, calls } = fakeIo({}, TWO_SHARDS)

  const summary = await backfill(parseArgs(['cross-database-backfill', '--batch', '2']), io)

  assert.deepEqual(summary['shard-1-local'], { batches: 3, rows: 5 })
  assert.deepEqual(summary['shard-2-local'], { batches: 3, rows: 5 })
  for (const args of selects(calls)) assert.equal(args[2], 'global-local')
})

test('E6 a dry run of a cross-database backfill selects on the source and writes nothing', async () => {
  const { io, calls } = fakeIo({}, TWO_SHARDS)

  await backfill(parseArgs(['cross-database-backfill', '--dry-run']), io)

  assert.deepEqual(updates(calls), [])
  assert.ok(selects(calls).length > 0)
  for (const args of selects(calls)) assert.equal(args[2], 'global-local')
})

test('E6 on staging the source and the target are the remote databases of that environment', async () => {
  const { io, calls } = fakeIo({ GITHUB_ACTIONS: 'true' }, TWO_SHARDS)

  await backfill(parseArgs(['cross-database-backfill', '--env', 'stg']), io)

  assert.deepEqual(selects(calls)[0].slice(2, 6), ['global-stg', '--env', 'stg', '--remote'])
  assert.deepEqual(updates(calls)[0].slice(2, 6), ['shard-1-stg', '--env', 'stg', '--remote'])
})

test('E6 a backfill without source still selects where it applies', async () => {
  const { io, calls } = fakeIo({}, TWO_SHARDS)

  await backfill(parseArgs(['example-backfill', '--batch', '10']), io)

  assert.deepEqual(
    selects(calls).map((args) => args[2]),
    ['shard-1-local', 'shard-2-local'],
  )
})

test('E6 a source that is not global or shard is refused when the backfill loads', async () => {
  await assert.rejects(loadBackfill('bad-source-backfill', FIXTURES), /source/)
})

// Windows caps a whole command line near 32,000 characters: a batch whose statements pass the cap goes in
// several commands, each statement whole, in order.
test('a batch too long for one command line is split between commands', async () => {
  const long = Array.from({ length: 4 }, (_, i) => ({ id: `0${i + 1}`, email: 'x'.repeat(9000) }))
  const calls = []
  const io = {
    env: {},
    log: () => {},
    readConfig: () => CONFIG,
    load: (name) => loadBackfill(name, FIXTURES),
    wrangler: (args) => {
      calls.push(args)
      return args.includes('--json') ? JSON.stringify([{ results: long }]) : ''
    },
  }

  await backfill(parseArgs(['example-backfill', '--batch', '10']), io)

  const commands = updates(calls).map((args) => args.at(-1))
  assert.ok(commands.length > 1)
  for (const command of commands) assert.ok(command.length < 30_000)
  const written = commands.join(';\n').match(/WHERE id = '\d+'/g)
  assert.deepEqual(written, [
    "WHERE id = '01'",
    "WHERE id = '02'",
    "WHERE id = '03'",
    "WHERE id = '04'",
  ])
})

// A backfill that reads the shards and writes DB_GLOBAL runs once per shard, each with its binding.
test('a backfill with source shard selects on each shard and applies on DB_GLOBAL', async () => {
  const { io, calls } = fakeIo({}, TWO_SHARDS)
  const bindings = []
  io.load = async () => ({
    description: 'Shards to global',
    database: 'global',
    source: 'shard',
    // biome-ignore lint/complexity/useMaxParams: the backfill contract calls select(limit, after, binding).
    select: (limit, after, binding) => {
      bindings.push(binding)
      return `SELECT id FROM core_member_access WHERE (${after} IS NULL OR id > ${after}) ORDER BY id LIMIT ${limit}`
    },
    apply: (rows) =>
      rows.map(
        (row) => `UPDATE core_user_membership SET main_role = 'owner' WHERE id = '${row.id}'`,
      ),
  })

  const summary = await backfill(parseArgs(['shards-to-global', '--batch', '10']), io)

  assert.deepEqual(summary, { 'global-local': { batches: 2, rows: 10 } })
  assert.deepEqual(bindings, ['DB_SHARD_1', 'DB_SHARD_2'])
  assert.deepEqual(
    selects(calls).map((args) => args[2]),
    ['shard-1-local', 'shard-2-local'],
  )
  assert.deepEqual(
    updates(calls).map((args) => args[2]),
    ['global-local', 'global-local'],
  )
  await assert.rejects(
    backfill(parseArgs(['shards-to-global', '--after', '03']), io),
    /--after needs a single database/,
  )
})
