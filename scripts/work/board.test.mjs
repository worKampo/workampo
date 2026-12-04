import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activeTickets, boardField, ciSummary, moveCard, statusLine, taskCounts } from './board.mjs'
import { BOARD_API, CONFIG, data, fakeIo } from './work-test-support.mjs'

test('moveCard uses BOARD_TOKEN for every board call when the job has one', () => {
  const url = 'https://github.com/worKampo/workampo/issues/15'
  const env = { GH_TOKEN: 'workflow-token', BOARD_TOKEN: 'board-token' }
  const io = fakeIo(BOARD_API, { env })
  moveCard(io, { issueUrl: url, column: 'Done', args: {}, config: CONFIG })
  assert.equal(io.calls.length, 4)
  assert.equal(io.envs.length, 4)
  assert.ok(io.envs.every((e) => e.GH_TOKEN === 'board-token'))
  assert.deepEqual(io.warnings, [])

  const without = fakeIo(BOARD_API, { env: { GH_TOKEN: 'workflow-token' } })
  moveCard(without, { issueUrl: url, column: 'Done', args: {}, config: CONFIG })
  assert.deepEqual(without.envs, [])

  const denied = fakeIo({ ...BOARD_API, 'gh project view': new Error('HTTP 403') }, { env })
  moveCard(denied, { issueUrl: url, column: 'Done', args: {}, config: CONFIG })
  assert.match(denied.warnings[0], /board App .*Set the card to Done by hand/)
})

test('status: one line per ticket in Define, Build or Review', () => {
  const lines = activeTickets(data()).map(statusLine)
  assert.deepEqual(lines, [
    '#9 L · Process automation · Build › Implement · wave 1 of 4 · tasks 2/3 · next: wave 2 (T2, T5)',
    '#12 M · Invite by email · Review · tasks 0/0 · next: person verifies',
  ])
})

test('status without the board falls back to PRs and ticket branches', () => {
  assert.deepEqual(
    activeTickets(data({ board: null })).map((t) => [t.number, t.column]),
    [
      [9, null],
      [12, null],
    ],
  )
})

test('board fields and CI summary', () => {
  assert.equal(boardField({ 'Espera a': 'Persona' }, 'Espera a'), 'Persona')
  assert.equal(boardField({ esperaA: 'Persona' }, 'Espera a'), 'Persona')
  assert.deepEqual(taskCounts('- [x] a\n  * [ ] b\ntext [ ]'), { done: 1, total: 2 })
  assert.equal(ciSummary([]), 'no checks')
  assert.equal(ciSummary([{ status: 'COMPLETED', conclusion: 'FAILURE' }]), 'failing')
  assert.equal(ciSummary([{ status: 'IN_PROGRESS', conclusion: '' }]), 'pending')
  assert.equal(
    ciSummary([{ state: 'SUCCESS' }, { status: 'COMPLETED', conclusion: 'SKIPPED' }]),
    'passing',
  )
})
