// Ticket 302: `board move` puts the card in its place: --after, --first, or the agreed order.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refusal } from '../_shared/work-test-support.mjs'
import {
  BOARD_COLUMNS,
  boardReads,
  mutations,
  ORDER,
  page,
} from '../board/_shared/board-test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { boardMove } from './board-move.mjs'

// Ready holds 102, 111 and 500, in that order; 101 is in Build, 103 is not on the board.
const CARDS = [
  [101, 'Build'],
  [102, 'Ready'],
  [111, 'Ready'],
  [500, 'Ready'],
  [60, 'Review'],
]
// biome-ignore lint/complexity/useMaxParams: a test helper read as move(number, column, args, responses).
const move = async (number, column, args = {}, responses = {}) => {
  const io = fakeIo({
    'gh issue view': { ...ISSUE_15, url: `https://github.com/worKampo/workampo/issues/${number}` },
    ...BOARD_COLUMNS,
    ...ORDER,
    'gh api graphql': page(CARDS),
    'gh api -X POST graphql': '{}',
    ...responses,
  })
  const full = { numbers: [number], column, json: false, dryRun: false, ...args }
  const error = await refusal(() => boardMove(io, { args: full, config: CONFIG }))
  return { io, error }
}

test('--after <m> moves the column, then puts the card right after the card of #m', async () => {
  const { io, error } = await move(101, 'Ready', { after: 102 })
  assert.equal(error, null)
  const calls = io.calls.map((call) => call.join(' '))
  const edit = calls.findIndex((call) => call.startsWith('gh project item-edit'))
  const [write] = mutations(io)
  assert.ok(edit >= 0 && calls.indexOf(write) > edit, 'the column first, then the position')
  assert.match(write, /updateProjectV2ItemPosition/)
  assert.match(write, /-f project=P1 -f item=I-101 -f after=I-102$/)
  assert.equal(io.output.at(-1), '#101: card moved to Ready, after #102')
})

test('--first puts the card first in the column: no after id', async () => {
  const { io, error } = await move(101, 'Ready', { first: true })
  assert.equal(error, null)
  const [write] = mutations(io)
  assert.match(write, /-f item=I-101$/)
  assert.ok(!write.includes('after='))
  assert.equal(io.output.at(-1), '#101: card moved to Ready, first')
})

test('a card that is already right after #m is not moved again', async () => {
  const { io, error } = await move(111, 'Ready', { after: 102 })
  assert.equal(error, null)
  assert.deepEqual(mutations(io), [])
  assert.equal(io.output.at(-1), '#111: card moved to Ready, after #102 (already in place)')
})

test('--after a card of another column is refused and nothing moves', async () => {
  const { io, error } = await move(101, 'Ready', { after: 60 })
  assert.match(error.message, /#60 is in Review, not in Ready/)
  assert.deepEqual(writeCalls(io), [])
})

test('--after a card that is not on the board is refused and nothing moves', async () => {
  const { io, error } = await move(101, 'Ready', { after: 77 })
  assert.match(error.message, /#77 is not on the board/)
  assert.deepEqual(writeCalls(io), [])
})

test('--after the card itself is refused and nothing moves', async () => {
  const { io, error } = await move(102, 'Ready', { after: 102 })
  assert.match(error.message, /cannot go after itself/)
  assert.deepEqual(writeCalls(io), [])
})

test('an unreadable board refuses --after before moving anything', async () => {
  const { io, error } = await move(
    101,
    'Ready',
    { after: 102 },
    { 'gh api graphql': new Error('HTTP 502') },
  )
  assert.match(error.message, /the board cannot be read: .*HTTP 502/)
  assert.deepEqual(writeCalls(io), [])
})

test('into Ready with no option, the card takes its place in the agreed order (first)', async () => {
  const { io, error } = await move(101, 'Ready')
  assert.equal(error, null)
  const [write] = mutations(io)
  assert.match(write, /-f item=I-101$/)
  assert.equal(io.output.at(-1), '#101: card moved to Ready, first')
})

test('into Ready with no option, a card in the middle of the order goes after the one before it', async () => {
  const cards = [
    [103, 'Build'],
    [102, 'Ready'],
    [111, 'Ready'],
    [500, 'Ready'],
  ]
  const { io } = await move(103, 'Ready', {}, { 'gh api graphql': page(cards) })
  const [write] = mutations(io)
  assert.match(write, /-f item=I-103 -f after=I-102$/)
  assert.equal(io.output.at(-1), '#103: card moved to Ready, after #102')
})

test('into Ready with no option, a card of an unordered PRD or outside the order goes last', async () => {
  const cards = [
    [777, 'Build'],
    [102, 'Ready'],
    [500, 'Ready'],
  ]
  const { io } = await move(777, 'Ready', {}, { 'gh api graphql': page(cards) })
  assert.match(mutations(io)[0], /-f item=I-777 -f after=I-500$/)
})

test('into Backlog with no option follows the order too', async () => {
  const { io } = await move(
    101,
    'Backlog',
    {},
    {
      'gh api graphql': page([
        [101, 'Ready'],
        [111, 'Backlog'],
      ]),
    },
  )
  assert.match(mutations(io)[0], /-f item=I-101$/)
})

test('another column with no option is moved as before: the order is not read', async () => {
  const { io, error } = await move(101, 'Review')
  assert.equal(error, null)
  assert.deepEqual(mutations(io), [])
  assert.ok(!io.calls.some((call) => call.includes('graphql')))
  assert.deepEqual(io.output.at(-1), '#101: card moved to Review')
})

test('an order that cannot be read still moves the card, with a warning', async () => {
  const { io, error } = await move(
    101,
    'Ready',
    {},
    {
      [`gh api --paginate repos/${CONFIG.github.repository}/issues?`]: new Error('HTTP 500'),
    },
  )
  assert.equal(error, null)
  assert.match(io.warnings.join('\n'), /not placed: the order cannot be read/)
  assert.deepEqual(mutations(io), [])
  assert.equal(io.output.at(-1), '#101: card moved to Ready')
})

test('a card new to the board is found by a second read after it is added', async () => {
  const { io } = await move(
    103,
    'Ready',
    { after: 102 },
    {
      'gh api graphql': boardReads(page(CARDS), page([...CARDS, [103, 'Ready']])),
    },
  )
  assert.match(mutations(io)[0], /-f item=I-103 -f after=I-102$/)
})

test('a failing position write leaves the card moved and warns', async () => {
  const { io, error } = await move(
    101,
    'Ready',
    { after: 102, json: true },
    {
      'gh api -X POST graphql': new Error('HTTP 403'),
    },
  )
  assert.equal(error, null)
  assert.match(io.warnings.join('\n'), /moved but is not placed: .*HTTP 403/)
  assert.deepEqual(JSON.parse(io.output.at(-1)), {
    number: 101,
    column: 'Ready',
    moved: true,
    placed: false,
    after: 102,
  })
})

test('--json says where the card went', async () => {
  const { io } = await move(101, 'Ready', { first: true, json: true })
  assert.deepEqual(JSON.parse(io.output.at(-1)), {
    number: 101,
    column: 'Ready',
    moved: true,
    placed: true,
    after: null,
  })
})

test('--dry-run reads, writes nothing and says where the card would go', async () => {
  const { io, error } = await move(101, 'Ready', { after: 102, dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
  assert.match(io.output.join('\n'), /Would place #101 after #102 in Ready/)
})
