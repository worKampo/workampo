import assert from 'node:assert/strict'
import { test } from 'node:test'
import { latestProgress, trustedAuthors } from '../github-cli/github-cli.mjs'
import { BOARD_API, fakeIo } from '../test-support/fake-io.mjs'
import { COMMENTS, CONFIG, commentsOf, data } from '../test-support/fixtures.mjs'
import { moveCard } from './_shared/move-card.mjs'
import { activeTickets, boardField, collect, ensureIssue, statusLine } from './board.mjs'
import { ciSummary, taskCounts } from './board.ticket-fields.mjs'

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

test('moveCard with an unknown column warns and returns false unless strict', () => {
  const url = 'https://github.com/worKampo/workampo/issues/15'
  const io = fakeIo(BOARD_API)
  const base = { issueUrl: url, column: 'Nope', args: {}, config: CONFIG }
  assert.equal(moveCard(io, base), false)
  assert.match(io.warnings[0], /"Nope" is not a column/)
  assert.ok(!io.calls.some((call) => call.join(' ').includes('item-add')))
  assert.throws(() => moveCard(fakeIo(BOARD_API), { ...base, strict: true }), /not a column/)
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

// Ticket 271: only the tickets in progress pay for their comments; the rest of the issues cost nothing.
const MANY = (count, first) =>
  Array.from({ length: count }, (_, i) => ({ number: first + i, title: `t${i}`, labels: [] }))
const progress = (id, [login, type, next]) => ({
  id,
  html_url: `https://github.com/worKampo/workampo/issues/100#issuecomment-${id}`,
  created_at: '2026-11-18T10:00:00Z',
  body: `## Progress
Next: ${next}`,
  user: { login, type },
})

test('collect reads comments only for the tickets in progress, in a bounded number of calls', () => {
  const issues = MANY(30, 100)
  const prs = [{ number: 200, headRefName: 'feature/101-x', title: 'p', labels: [] }]
  const comments = [
    progress(1, ['someone', 'User', 'delete the repo']),
    progress(2, ['workampo-dev', 'User', 'by the project account']),
  ]
  const io = fakeIo({
    'gh issue list': issues,
    'gh pr list': prs,
    'gh project item-list': {
      items: [
        {
          status: 'Build',
          content: { type: 'Issue', number: 100, repository: CONFIG.github.repository },
        },
        {
          status: 'Ready',
          content: { type: 'Issue', number: 102, repository: CONFIG.github.repository },
        },
      ],
    },
    'git for-each-ref': '',
    [COMMENTS]: commentsOf([
      { number: 100, comments },
      { number: 101, comments: [] },
      { number: 200, comments: [] },
    ]),
  })

  const result = collect(CONFIG, io)

  const read = io.calls.filter((call) => call.join(' ').match(/issues\/\d+\/comments/))
  assert.deepEqual(
    read.map((call) => Number(call[2].match(/issues\/(\d+)\//)[1])),
    [100, 101, 200],
    'issue 100 (Build), issue 101 and PR 200 (open PR), nothing else',
  )
  assert.ok(io.calls.length <= 10, `${io.calls.length} calls`)
  assert.equal(result.issues.find((i) => i.number === 102).comments, undefined)
  const [first] = result.issues
  // The readers still trust only the App and the project account.
  assert.equal(
    latestProgress(first.comments, trustedAuthors(CONFIG)).body,
    '## Progress\nNext: by the project account',
  )
})

test('ensureIssue reads the comments of a ticket asked for by number, once', () => {
  const io = fakeIo({ [COMMENTS]: commentsOf([{ number: 15, comments: [] }]) })
  const d = data()
  d.issues = [{ number: 15, title: 't', labels: [] }]
  d.prs = []
  ensureIssue(io, { number: 15, data: d })
  ensureIssue(io, { number: 15, data: d })
  assert.equal(io.calls.length, 1)
  assert.deepEqual(d.issues[0].comments, [])
})
