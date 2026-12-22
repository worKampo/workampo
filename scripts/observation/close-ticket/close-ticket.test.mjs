// Ticket 299: the observation window closes the PRD with its last ticket, like `pnpm work close`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOARD_COLUMNS } from '../../work/board/_shared/board-test-support.mjs'
import { fakeIo } from '../../work/test-support/fake-io.mjs'
import { CONFIG } from '../../work/test-support/fixtures.mjs'
import { closeTicket } from './close-ticket.mjs'

const REPO = CONFIG.github.repository
const url = (number) => `https://github.com/${REPO}/issues/${number}`
const TEMPLATE = '## Hypothesis\n<!-- Optional -->\n\n## Goals\n'
const WITH = '## Hypothesis\nCreemos que A hará que B.\n\n## Goals\n'
// The issue as the REST API gives it to observation-check.
const TICKET = { number: 15, html_url: url(15), state: 'open', body: 'PRD #12\n' }

const ioFor = (subs, { prdBody = TEMPLATE, extra = {} } = {}) =>
  fakeIo(
    {
      ...BOARD_COLUMNS,
      [`gh api repos/${REPO}/issues/15/parent`]: new Error('HTTP 404'),
      'gh issue close': '',
      'gh issue view 12': { number: 12, url: url(12), state: 'OPEN', body: prdBody },
      'gh api --paginate': () => subs.map((s) => JSON.stringify(s)).join('\n'),
      [`gh api repos/${REPO}/issues/12/comments`]: '',
      ...extra,
    },
    { env: { GH_TOKEN: 'x' } },
  )
const closes = (io) =>
  io.calls.map((call) => call.join(' ')).filter((call) => call.startsWith('gh issue close'))
const moved = (io) =>
  io.calls
    .map((call) => call.join(' '))
    .filter((call) => call.startsWith('gh project item-add'))
    .map((call) => call.split('--url ')[1])
const closedLast = [{ number: 15, id: 2, state: 'open' }]

test('the last open ticket of a PRD closes it and moves both cards to Done', () => {
  const io = ioFor([{ number: 14, id: 1, state: 'closed' }, ...closedLast])
  closeTicket(io, { issue: TICKET, config: CONFIG })
  assert.equal(closes(io).length, 2)
  assert.match(closes(io)[0], /^gh issue close 15 .*--reason completed/)
  assert.match(closes(io)[1], /^gh issue close 12 .*--reason completed .*observation window.*#15/)
  assert.deepEqual(moved(io), [url(15), url(12)])
  assert.deepEqual(io.warnings, [])
})

test('a PRD with another open ticket, a ticket with no PRD or a permanent PRD changes nothing', () => {
  const others = ioFor([...closedLast, { number: 16, id: 3, state: 'open' }])
  closeTicket(others, { issue: TICKET, config: CONFIG })
  assert.equal(closes(others).length, 1)

  const orphan = ioFor(closedLast)
  closeTicket(orphan, { issue: { ...TICKET, body: 'Intent' }, config: CONFIG })
  assert.equal(closes(orphan).length, 1)
  assert.deepEqual(moved(orphan), [url(15)])

  const permanent = ioFor(closedLast)
  closeTicket(permanent, { issue: { ...TICKET, body: 'PRD #390\n' }, config: CONFIG })
  assert.equal(closes(permanent).length, 1)
})

test('a PRD with a hypothesis and no "Outcome review" is not closed, only warned', () => {
  const io = ioFor(closedLast, { prdBody: WITH })
  closeTicket(io, { issue: TICKET, config: CONFIG })
  assert.equal(closes(io).length, 1)
  assert.match(io.warnings.join('\n'), /PRD #12 has a hypothesis and no "Outcome review"/)

  const reviewed = ioFor(closedLast, {
    prdBody: WITH,
    extra: {
      [`gh api repos/${REPO}/issues/12/comments`]: JSON.stringify({
        user: { login: 'workampo-dev', type: 'User' },
        body: '## Outcome review\nContinue.',
      }),
    },
  })
  closeTicket(reviewed, { issue: TICKET, config: CONFIG })
  assert.equal(closes(reviewed).length, 2)
})

test('a failure closing the PRD warns and leaves the ticket closed', () => {
  const io = ioFor(closedLast, { extra: { 'gh api --paginate': new Error('HTTP 502') } })
  closeTicket(io, { issue: TICKET, config: CONFIG })
  assert.equal(closes(io).length, 1)
  assert.deepEqual(moved(io), [url(15)])
  assert.match(io.warnings.join('\n'), /the PRD of #15 is not closed: HTTP 502/)
})

// A ticket delivered in several PRs carries the label `pr:more` until its last PR: the window
// judged one of its PRs, not the ticket.
test('a ticket with pr:more is left open: no close, no card move, no PRD close, and says why', () => {
  const io = ioFor(closedLast)
  const labels = [{ name: 'size:L' }, { name: 'pr:more' }]
  closeTicket(io, { issue: { ...TICKET, labels }, config: CONFIG })
  assert.deepEqual(closes(io), [])
  assert.deepEqual(moved(io), [])
  // Not even a read of the PRD: nothing is called at all.
  assert.deepEqual(io.calls, [])
  assert.match(io.output.join('\n'), /#15.*pr:more.*more PRs to come/)
})
