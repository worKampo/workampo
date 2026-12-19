import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  checkJurisdictions,
  createArgs,
  missingVars,
  parseQueueTable,
  provision,
  RESOURCES,
} from './provision.mjs'

// What `wrangler queues list` prints: a cli-table3 table, the jurisdiction column only when known.
function queueTable(queues) {
  if (queues.length === 0) return '┌┐\n└┘\n'
  const head = Object.keys(queues[0])
  const line = (cells) => `│ ${cells.join(' │ ')} │`
  return [
    ' ⛅️ wrangler 4.161.0',
    '┌─┬─┐',
    line(head),
    '├─┼─┤',
    ...queues.map((queue) => line(head.map((key) => queue[key]))),
    '└─┴─┘',
    '',
  ].join('\n')
}

function fakeWrangler(existing = [], jurisdiction = { jurisdiction: 'eu' }) {
  const created = new Set(existing)
  const calls = []
  const run = (args) => {
    calls.push(args)
    const command = args.slice(0, 3).join(' ')
    if (command === 'd1 list --json')
      return JSON.stringify(
        RESOURCES.filter((r) => r.kind === 'd1' && created.has(r.name)).map((r) => ({
          name: r.name,
          uuid: `uuid-${r.name}`,
          ...jurisdiction,
        })),
      )
    if (command === 'kv namespace list')
      return JSON.stringify(
        RESOURCES.filter((r) => r.kind === 'kv' && created.has(r.name)).map((r) => ({
          title: r.name,
          id: `id-${r.name}`,
          ...jurisdiction,
        })),
      )
    if (command === 'queues list --page') {
      const queues = RESOURCES.filter((r) => r.kind === 'queue' && created.has(r.name))
      // One queue per page, so the list has to follow the pages.
      const queue = queues[Number(args[3]) - 1]
      return queueTable(
        queue
          ? [
              {
                id: `id-${queue.name}`,
                name: queue.name,
                ...('jurisdiction' in jurisdiction
                  ? { jurisdiction: jurisdiction.jurisdiction ?? '' }
                  : {}),
                created_on: '2026-12-19T00:00:00Z',
                producers: '0',
                consumers: '0',
              },
            ]
          : [],
      )
    }
    created.add(args.find((a) => /-(stg|prod)$/.test(a)))
    return ''
  }
  return { run, calls }
}

test('names each missing variable', () => {
  assert.deepEqual(missingVars({}), ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'])
  assert.deepEqual(missingVars({ CLOUDFLARE_API_TOKEN: 'x' }), ['CLOUDFLARE_ACCOUNT_ID'])
  assert.deepEqual(missingVars({ CLOUDFLARE_API_TOKEN: 'x', CLOUDFLARE_ACCOUNT_ID: 'y' }), [])
})

test('every create carries the EU jurisdiction', () => {
  for (const resource of RESOURCES) {
    const args = createArgs(resource)
    assert.deepEqual(args.slice(-2), ['--jurisdiction', 'eu'], resource.name)
  }
})

test('creates only what is missing and prints the IDs per environment', () => {
  const { run, calls } = fakeWrangler(['global-stg', 'landings-prod'])
  const ids = provision(run)

  // D1 and KV only: the queues have their own tests below.
  const creates = calls.filter((args) => args.includes('create') && args[0] !== 'queues')
  assert.equal(creates.length, 4)
  for (const args of creates.filter((a) => a[0] === 'd1'))
    assert.deepEqual(args.slice(-2), ['--jurisdiction', 'eu'])
  assert.deepEqual(ids, {
    stg: {
      DB_GLOBAL: 'uuid-global-stg',
      DB_SHARD_1: 'uuid-shard-1-stg',
      LANDINGS: 'id-landings-stg',
    },
    prod: {
      DB_GLOBAL: 'uuid-global-prod',
      DB_SHARD_1: 'uuid-shard-1-prod',
      LANDINGS: 'id-landings-prod',
    },
  })
})

test('a second run creates nothing', () => {
  const { run, calls } = fakeWrangler(RESOURCES.map((r) => r.name))
  provision(run)
  assert.equal(calls.filter((args) => args.includes('create')).length, 0)
})

test('refuses to reuse a resource outside the EU and names it', () => {
  for (const jurisdiction of [{ jurisdiction: 'us' }, { jurisdiction: null }]) {
    const { run, calls } = fakeWrangler(['global-stg'], jurisdiction)
    assert.throws(() => provision(run, () => {}), /global-stg.*not "eu"/)
    assert.equal(calls.filter((args) => args.includes('create')).length, 0)
  }
})

test('warns once when the list has no jurisdiction field', () => {
  const warnings = []
  const { run } = fakeWrangler(['global-stg', 'landings-prod'], {})
  provision(run, (message) => warnings.push(message))
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /global-stg, landings-prod/)
})

test('checkJurisdictions accepts eu without warning', () => {
  const [resource] = RESOURCES
  const existing = new Map([[`d1:${resource.name}`, { id: 'x', entry: { jurisdiction: 'eu' } }]])
  checkJurisdictions([resource], { existing, warn: () => assert.fail('no warning expected') })
})

// The copy queue and its dead-letter queue per environment (ADR-0096), created in the EU like D1, since
// a message carries a person's data.
const QUEUES = ['copies-stg', 'copies-dlq-stg', 'copies-prod', 'copies-dlq-prod']

test('lists the copy queue and its dead-letter queue for each environment', () => {
  assert.deepEqual(
    RESOURCES.filter((r) => r.kind === 'queue')
      .map((r) => r.name)
      .sort(),
    [...QUEUES].sort(),
  )
})

test('creates each queue with wrangler queues create and the EU jurisdiction', () => {
  const queues = RESOURCES.filter((r) => r.kind === 'queue')
  assert.equal(queues.length, QUEUES.length)
  for (const resource of queues) {
    const args = createArgs(resource)
    assert.deepEqual(args.slice(0, 3), ['queues', 'create', resource.name], resource.name)
    assert.deepEqual(args.slice(-2), ['--jurisdiction', 'eu'], resource.name)
  }
})

test('creates only the missing queues, found across the pages of the list', () => {
  const { run, calls } = fakeWrangler([
    ...RESOURCES.filter((r) => r.kind !== 'queue').map((r) => r.name),
    'copies-stg',
    'copies-dlq-prod',
  ])
  provision(run)
  const creates = calls.filter((args) => args.includes('create')).map((args) => args[2])
  assert.deepEqual(creates.sort(), ['copies-dlq-stg', 'copies-prod'])
})

test('refuses to reuse a queue outside the EU', () => {
  const { run } = fakeWrangler(['copies-prod'], { jurisdiction: null })
  assert.throws(() => provision(run, () => {}), /copies-prod.*not "eu"/)
})

test('parseQueueTable reads the rows, with or without the jurisdiction column', () => {
  const withJurisdiction = queueTable([
    { id: 'a', name: 'copies-stg', jurisdiction: 'eu', consumers: '1' },
    { id: 'b', name: 'other', jurisdiction: '', consumers: '0' },
  ])
  assert.deepEqual(parseQueueTable(`\x1b[34m${withJurisdiction}\x1b[39m`), [
    { id: 'a', name: 'copies-stg', jurisdiction: 'eu', consumers: '1' },
    { id: 'b', name: 'other', jurisdiction: null, consumers: '0' },
  ])
  assert.deepEqual(parseQueueTable(queueTable([{ id: 'a', name: 'copies-stg' }])), [
    { id: 'a', name: 'copies-stg' },
  ])
  assert.deepEqual(parseQueueTable(queueTable([])), [])
})
