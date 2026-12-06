import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BOARD_API,
  CONFIG,
  fakeIo,
  ISSUE_15,
  refusal,
  TODO,
  writeCalls,
} from '../work-test-support.mjs'

const move = async (args, responses = {}) => {
  const io = fakeIo({ 'gh issue view': ISSUE_15, ...BOARD_API, ...responses })
  // Non-literal specifier keeps knip quiet until the module exists; T5 restores a plain import.
  const { boardMove } = await import(new URL('./board-move.mjs', import.meta.url).href)
  const full = { numbers: [15], column: 'Review', json: false, dryRun: false, ...args }
  const error = await refusal(() => boardMove(io, { args: full, config: CONFIG }))
  return { io, error }
}

test('board move: moves the card of the issue URL and says so', TODO, async () => {
  const { io, error } = await move({ json: true })
  assert.equal(error, null)
  const calls = io.calls.map((call) => call.join(' '))
  assert.match(calls[0], /^gh issue view 15 --repo worKampo\/workampo --json .*url/)
  const add = calls.find((call) => call.startsWith('gh project item-add'))
  assert.ok(add?.endsWith(`--url ${ISSUE_15.url}`), add)
  assert.ok(calls.some((call) => call.startsWith('gh project item-edit')))
  assert.deepEqual(io.output, [JSON.stringify({ number: 15, column: 'Review', moved: true })])
})

test('board move: moved is false when the board could not be updated', TODO, async () => {
  const { io, error } = await move({ json: true }, { 'gh project view': new Error('HTTP 403') })
  assert.equal(error, null)
  assert.deepEqual(io.output, [JSON.stringify({ number: 15, column: 'Review', moved: false })])
  assert.equal(io.warnings.length, 1)
})

test(
  'board move: a column that is not an option of Status is refused with no write',
  TODO,
  async () => {
    const { io, error } = await move({ column: 'Nowhere' })
    assert.ok(error, 'expected a refusal')
    assert.match(error.message, /Nowhere/)
    assert.deepEqual(writeCalls(io), [])
  },
)

test('board move: --dry-run writes nothing', TODO, async () => {
  const { io, error } = await move({ dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
})

test(
  'board move: --dry-run --json says moved false and reads nothing from the board',
  TODO,
  async () => {
    const { io, error } = await move({ dryRun: true, json: true })
    assert.equal(error, null)
    assert.ok(!io.calls.some((call) => call[1] === 'project'), 'no gh project call')
    assert.equal(io.output.at(-1), JSON.stringify({ number: 15, column: 'Review', moved: false }))
  },
)
