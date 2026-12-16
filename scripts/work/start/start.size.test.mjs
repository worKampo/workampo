import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { start } from './start.mjs'
import { startIo } from './start.test-support.mjs'

// Ticket #501 (T3): `pnpm work start` on a ticket with no size: label says to refine it first; in the
// no-customers mode the agent sets the size when refining, otherwise the person confirms it.
//
// T1 of #501: a test that only passes once T3 lands wraps its assertions in assert.throws; T3
// replaces the wrap with its body. A test that already passes today is written plain.

const MODE_ON = { ...CONFIG, work: { ...CONFIG.work, noCustomers: true } }
const MODE_OFF = { ...CONFIG, work: { ...CONFIG.work, noCustomers: false } }

// The message of start on an issue with no size: label; nothing is written.
function refusal(config) {
  const io = startIo({ 'gh issue view 15': { ...ISSUE_15, labels: [] } })
  let message
  try {
    start(io, { args: { numbers: [15] }, config })
  } catch (error) {
    message = error.message
  }
  assert.ok(message, 'start must refuse an issue with no size: label')
  assert.deepEqual(writeCalls(io), [])
  return message
}

// T1 of #501: flips in T3 (replace assert.throws with its body)
const flipsInT3 = (body) => assert.throws(body, assert.AssertionError)

test('a ticket with no size: label is refused with "refine it first" in both modes', () => {
  for (const config of [MODE_ON, MODE_OFF]) {
    const message = refusal(config)
    assert.match(message, /#15 has no size: label/)
    flipsInT3(() => assert.match(message, /refine it first/))
  }
})

test('in the no-customers mode the message says the agent sets the size, not that the person confirms it', () => {
  const message = refusal(MODE_ON)
  flipsInT3(() => {
    assert.match(message, /agent sets/)
    assert.doesNotMatch(message, /person confirms/)
  })
})

test('with the mode off the message says the person confirms the size, not that the agent sets it', () => {
  const message = refusal(MODE_OFF)
  assert.match(message, /person confirms/)
  assert.doesNotMatch(message, /agent sets/)
})
