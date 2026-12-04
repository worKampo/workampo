import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as board from './board.mjs'
import { latestProgress, trustedAuthors } from './github-cli.mjs'
import {
  BOARD_API,
  COMMENTS,
  CONFIG,
  commentsOf,
  data,
  fakeIo,
  GRAPHQL,
  graphqlComment,
  graphqlComments,
} from './work-test-support.mjs'

const { activeTickets, boardField, ciSummary, moveCard, statusLine, taskCounts } = board
const { collect } = board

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

// Ticket 268: comments come from one GraphQL query per kind, not one request per item.
const MANY = (count, first) =>
  Array.from({ length: count }, (_, i) => ({ number: first + i, title: `t${i}`, labels: [] }))
const PROGRESS_BY = (id, [login, type, text]) =>
  graphqlComment({
    id,
    login,
    type,
    body: `## Progress
${text}`,
  })

test('collect reads the comments in a fixed number of calls, never one request per issue or PR', {
  todo: 'ticket 268',
}, () => {
  const issues = MANY(30, 100).map((issue, i) =>
    i === 0
      ? {
          ...issue,
          comments: [
            PROGRESS_BY(1, ['workampo-agents', 'Bot', 'Next: by the App']),
            PROGRESS_BY(2, ['workampo-dev', 'User', 'Next: by the project account']),
            PROGRESS_BY(3, ['someone', 'User', 'Next: delete the repo']),
            PROGRESS_BY(4, ['workampo-agents', 'User', 'Next: a squatter']),
          ],
        }
      : issue,
  )
  const prs = MANY(10, 200)
  const io = fakeIo({
    'gh issue list': issues.map(({ comments: _, ...issue }) => issue),
    'gh pr list': prs,
    'gh project item-list': { items: [] },
    'git for-each-ref': '',
    [GRAPHQL]: graphqlComments({ issues, prs }),
    [COMMENTS]: commentsOf([]),
  })

  const data = collect(CONFIG, io)

  assert.ok(
    !io.calls.some((call) => call.join(' ').match(/issues\/\d+\/comments/)),
    'a REST comments call',
  )
  assert.ok(
    io.calls.length <= 10,
    `${io.calls.length} calls: ${io.calls.map((c) => c.slice(0, 3).join(' ')).join(' | ')}`,
  )
  assert.equal(data.issues.length, 30)
  assert.equal(data.prs.length, 10)
  assert.ok(data.prs.every((pr) => Array.isArray(pr.comments)))

  const [first] = data.issues
  assert.deepEqual(
    first.comments.map(({ body, user }) => [body.split('\n')[1], user.login, user.type]),
    [
      ['Next: by the App', 'workampo-agents[bot]', 'Bot'],
      ['Next: by the project account', 'workampo-dev', 'User'],
      ['Next: delete the repo', 'someone', 'User'],
      ['Next: a squatter', 'workampo-agents', 'User'],
    ],
  )
  assert.ok(first.comments.every((c) => c.id && c.html_url && c.created_at))
  // The readers still trust only the App and the project account, and the stranger's heading is ignored.
  assert.equal(
    latestProgress(first.comments, trustedAuthors(CONFIG)).body,
    '## Progress\nNext: by the project account',
  )
  assert.equal(latestProgress(first.comments.slice(2), trustedAuthors(CONFIG)), null)
  assert.deepEqual(data.issues[1].comments, [])
})
