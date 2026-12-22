// Ticket 302: `board sort` puts Ready or Backlog in the order of the PRD chain and its sub-issues.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refusal } from '../_shared/work-test-support.mjs'
import { BOARD_COLUMNS, mutations, ORDER, page } from '../board/_shared/board-test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { boardSort } from './board-sort.mjs'

// Ready, as the board has it: out of order, with a card of Mantenimiento (500) in the middle.
const CARDS = [
  [111, 'Ready'],
  [500, 'Ready'],
  [60, 'Build'],
  [101, 'Ready'],
  [900, 'Ready'],
  [102, 'Ready'],
  [777, 'Ready'],
  [30, 'Backlog'],
]
// biome-ignore lint/complexity/useMaxParams: a test helper read as sort(column, args, responses).
const sort = async (column, args = {}, responses = {}) => {
  const io = fakeIo({
    ...BOARD_COLUMNS,
    ...ORDER,
    'gh api graphql': page(CARDS),
    'gh api -X POST graphql': '{}',
    ...responses,
  })
  const full = { numbers: [], column, json: false, dryRun: false, ...args }
  const error = await refusal(() => boardSort(io, { args: full, config: CONFIG }))
  return { io, error }
}
const writes = (io) =>
  mutations(io).map((call) => ({
    item: call.match(/item=I-(\d+)/)[1],
    after: call.match(/after=I-(\d+)/)?.[1] ?? null,
  }))

test('sort Ready: the cards go in the order of the chain, the unordered PRDs and the unknown ones last', async () => {
  const { io, error } = await sort('Ready')
  assert.equal(error, null)
  // 111 500 101 900 102 777  →  101 102 111 500 900 777
  assert.deepEqual(writes(io), [
    { item: '101', after: null },
    { item: '102', after: '101' },
  ])
  assert.match(io.output.at(-1), /^Ready: 6 cards, 2 moved \(#101, #102\)$/)
})

test('sort Backlog works on that column only', async () => {
  const { io, error } = await sort(
    'Backlog',
    {},
    {
      'gh api graphql': page([
        [900, 'Backlog'],
        [101, 'Backlog'],
        [111, 'Ready'],
      ]),
    },
  )
  assert.equal(error, null)
  assert.deepEqual(writes(io), [{ item: '101', after: null }])
})

test('a column already in order writes nothing and says so', async () => {
  const { io, error } = await sort(
    'Ready',
    {},
    {
      'gh api graphql': page([
        [101, 'Ready'],
        [102, 'Ready'],
        [777, 'Ready'],
      ]),
    },
  )
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
  assert.match(io.output.at(-1), /already in order/)
})

test('sorting twice is the same as once: the second run finds nothing to move', async () => {
  const { io } = await sort(
    'Ready',
    {},
    {
      'gh api graphql': page([
        [101, 'Ready'],
        [102, 'Ready'],
        [111, 'Ready'],
        [500, 'Ready'],
        [900, 'Ready'],
        [777, 'Ready'],
      ]),
    },
  )
  assert.deepEqual(mutations(io), [])
})

test('every page of the board is read', async () => {
  let at = 0
  const pages = [page([[111, 'Ready']], { next: 'C1' }), page([[101, 'Ready']])]
  const { io } = await sort(
    'Ready',
    {},
    {
      'gh api graphql': (args) => {
        if (at === 1) assert.ok(args.includes('cursor=C1'))
        return pages[at++]
      },
    },
  )
  assert.equal(at, 2)
  assert.deepEqual(writes(io), [{ item: '101', after: null }])
})

test('other columns are refused with no read', async () => {
  const { io, error } = await sort('Build')
  assert.match(error.message, /board sort takes Ready or Backlog, not "Build"/)
  assert.deepEqual(io.calls, [])
})

test('an unreadable order or board is refused with no write', async () => {
  const bad = await sort(
    'Ready',
    {},
    { [`gh api --paginate repos/${CONFIG.github.repository}/issues?`]: new Error('HTTP 500') },
  )
  assert.match(bad.error.message, /cannot be read: .*HTTP 500/)
  assert.deepEqual(writeCalls(bad.io), [])
  const none = await sort('Ready', {}, { 'gh api graphql': new Error('HTTP 502') })
  assert.match(none.error.message, /cannot be read: .*HTTP 502/)
})

test('a failed move says how far it got and that a second run finishes the work', async () => {
  let writesDone = 0
  const { error } = await sort(
    'Ready',
    {},
    {
      'gh api -X POST graphql': () => {
        if (writesDone++ === 1) throw new Error('HTTP 403')
        return '{}'
      },
    },
  )
  assert.match(error.message, /only partly sorted \(1 of 2 moves done\): HTTP 403/)
  assert.match(error.message, /Run it again/)
})

test('--dry-run reads, writes nothing and lists what it would run', async () => {
  const { io, error } = await sort('Ready', { dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
  assert.equal(
    io.output.filter((line) => line.startsWith('Would run: gh api -X POST graphql')).length,
    2,
  )
  assert.match(io.output.at(-1), /2 moved .*dry run/)
})

test('--json prints only the result', async () => {
  const { io } = await sort('Ready', { json: true, dryRun: true })
  assert.deepEqual(
    io.output.map((line) => JSON.parse(line)),
    [{ column: 'Ready', cards: 6, moved: [101, 102], dryRun: true }],
  )
})

test('cards of the PRDs without order keep the board relative order, whatever the configuration lists', async () => {
  // 390 is listed after 384 in work.unorderedPrds, and the board has them the other way round.
  const cards = [
    [900, 'Ready'],
    [500, 'Ready'],
    [101, 'Ready'],
  ]
  const { io, error } = await sort('Ready', {}, { 'gh api graphql': page(cards) })
  assert.equal(error, null)
  assert.deepEqual(writes(io), [{ item: '101', after: null }])
})
