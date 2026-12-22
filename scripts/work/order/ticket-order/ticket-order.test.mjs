// Ticket 302: the whole order of the board, from the chain of PRDs and the order of their sub-issues.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ORDER, ORDERED } from '../../board/_shared/board-test-support.mjs'
import { orderResponses, prd, sub } from '../../start/start.test-support.mjs'
import { fakeIo, writeCalls } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'
import { rankOf, readTicketOrder } from './ticket-order.mjs'

test('the order is the chain of PRDs, each with its sub-issues in order; the PRDs without order are left out', () => {
  const io = fakeIo(ORDER)
  assert.deepEqual(readTicketOrder(io, { config: CONFIG }), ORDERED)
  assert.deepEqual(writeCalls(io), [])
})

test('MVP PRDs come before Post-MVP ones whatever their numbers', () => {
  const io = fakeIo(
    orderResponses({
      openPrds: [prd(5, 'Post-MVP'), prd(8)],
      subIssues: { 5: [sub(50)], 8: [sub(80)], 384: [], 390: [] },
    }),
  )
  assert.deepEqual(readTicketOrder(io, { config: CONFIG }), [8, 80, 5, 50])
})

test('a blocker orders its PRD first even with a higher number; free PRDs go by number', () => {
  const io = fakeIo(
    orderResponses({
      openPrds: [prd(20), prd(30), prd(10)],
      blockedBy: { 10: [30], 20: [10] },
      subIssues: { 10: [], 20: [], 30: [], 384: [], 390: [] },
    }),
  )
  assert.deepEqual(readTicketOrder(io, { config: CONFIG }), [30, 10, 20])
})

test('a broken chain (a cycle) still orders every PRD, by number', () => {
  const io = fakeIo(
    orderResponses({
      openPrds: [prd(2), prd(1)],
      blockedBy: { 1: [2], 2: [1] },
      subIssues: { 1: [], 2: [], 384: [], 390: [] },
    }),
  )
  assert.deepEqual(readTicketOrder(io, { config: CONFIG }), [1, 2])
})

test('a failed read throws', () => {
  const io = fakeIo({
    ...ORDER,
    [`gh api --paginate repos/${CONFIG.github.repository}/issues?`]: new Error('HTTP 500'),
  })
  assert.throws(() => readTicketOrder(io, { config: CONFIG }), /HTTP 500/)
})

test('two cards outside the order have the same rank, so the board keeps their relative order', () => {
  const rank = rankOf(ORDERED)
  assert.equal(rank(500), rank(900))
  assert.equal(rank(500), Number.POSITIVE_INFINITY)
})

test('the reads of blockers and sub-issues keep only the configured repository', () => {
  const io = fakeIo(ORDER)
  readTicketOrder(io, { config: CONFIG })
  const filters = io.calls.map((call) => call.join(' ')).filter((call) => call.includes('--jq'))
  assert.ok(filters.length > 0)
  for (const call of filters.filter((c) => /blocked_by|sub_issues/.test(c)))
    assert.match(call, /endswith\("\/repos\/workampo\/workampo"\)/)
})

test('rankOf: the position in the order; Infinity outside it', () => {
  const rank = rankOf([7, 3])
  assert.deepEqual([rank(7), rank(3), rank(99)], [0, 1, Number.POSITIVE_INFINITY])
})
