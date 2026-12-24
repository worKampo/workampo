// Ticket 417: the card of a PRD follows its tickets: Build when one starts, Ready when all are
// Ready, back to Backlog when one leaves Ready, Done with its last ticket.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { workspaceGit } from '../../_shared/work-test-support.mjs'
import { boardMove } from '../../board-move/board-move.mjs'
import { close } from '../../close/close.mjs'
import { start } from '../../start/start.mjs'
import { startIo } from '../../start/start.test-support.mjs'
import { fakeIo, IDENTITY, writeCalls } from '../../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../../test-support/fixtures.mjs'
import { BOARD_COLUMNS, ORDER, page } from '../_shared/board-test-support.mjs'
import { followColumn } from './prd-card.mjs'

const REPO = CONFIG.github.repository
const url = (number) => `https://github.com/${REPO}/issues/${number}`
// PRD 10 has tickets 101, 102 and 103; 11 has 111 and 112; each ticket's body names its PRD.
const PRD_OF = { 101: 10, 102: 10, 103: 10, 111: 11, 112: 11 }
const issueView = ([, , number]) => ({
  number: Number(number),
  url: url(number),
  state: 'OPEN',
  body: PRD_OF[number] ? `PRD #${PRD_OF[number]}\n` : '',
})
// A ticket whose GitHub parent is not set: the read answers 404 and the body's "PRD #N" decides.
const NO_PARENT = Object.fromEntries(
  [7, 15, 101, 102, 103, 111, 112, 500].map((n) => [
    `gh api repos/${REPO}/issues/${n}/parent`,
    new Error('HTTP 404'),
  ]),
)
const edits = (io) =>
  io.calls
    .map((call) => call.join(' '))
    .filter((call) => call.startsWith('gh project item-add'))
    .map((call) => call.split('--url ')[1])

const moveIo = (cards, extra = {}) =>
  fakeIo({
    ...BOARD_COLUMNS,
    ...ORDER,
    ...NO_PARENT,
    'gh issue view': issueView,
    'gh api graphql': page(cards),
    'gh api -X POST graphql': '{}',
    ...extra,
  })
const move = (io, { number, column }) =>
  boardMove(io, { args: { numbers: [number], column, json: false, dryRun: false }, config: CONFIG })
const optionOf = (io) =>
  io.calls.filter((c) => c[1] === 'project' && c[2] === 'item-edit').map((c) => c.at(-1))

test('board move to Ready: the PRD follows when no open ticket of it is left outside Ready', () => {
  const io = moveIo([
    [10, 'Backlog'],
    [101, 'Ready'],
    [102, 'Ready'],
    [103, 'Backlog'],
  ])
  move(io, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(io), [url(103), url(10)])
  assert.deepEqual(optionOf(io), ['O-Ready', 'O-Ready'])
  assert.match(io.output.join('\n'), /#10: card moved to Ready/)
})

test('board move to Ready: a PRD with a ticket still in Backlog, or a PRD in Build, stays', () => {
  const backlog = moveIo([
    [10, 'Backlog'],
    [101, 'Backlog'],
    [102, 'Ready'],
    [103, 'Backlog'],
  ])
  move(backlog, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(backlog), [url(103)])

  const building = moveIo([
    [10, 'Build'],
    [101, 'Done'],
    [102, 'Ready'],
    [103, 'Backlog'],
  ])
  move(building, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(building), [url(103)])
})

test('board move to Ready: a ticket with no card counts as Backlog, a closed ticket does not count', () => {
  const noCard = moveIo([
    [10, 'Backlog'],
    [102, 'Ready'],
    [103, 'Backlog'],
  ])
  move(noCard, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(noCard), [url(103)])

  const closed = moveIo(
    [
      [10, 'Backlog'],
      [103, 'Backlog'],
    ],
    {
      [`gh api --paginate repos/${REPO}/issues/`]: () =>
        ['101', '102', '103']
          .map((n, i) =>
            JSON.stringify({ number: Number(n), id: 1, state: i < 2 ? 'closed' : 'open' }),
          )
          .join('\n'),
    },
  )
  move(closed, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(closed), [url(103), url(10)])
})

test('board move to Backlog: a PRD in Ready goes back to Backlog, one in another column stays', () => {
  const ready = moveIo([
    [10, 'Ready'],
    [101, 'Ready'],
    [102, 'Ready'],
    [103, 'Ready'],
  ])
  move(ready, { number: 103, column: 'Backlog' })
  assert.deepEqual(edits(ready), [url(103), url(10)])
  assert.deepEqual(optionOf(ready), ['O-Backlog', 'O-Backlog'])

  const building = moveIo([
    [10, 'Build'],
    [103, 'Ready'],
  ])
  move(building, { number: 103, column: 'Backlog' })
  assert.deepEqual(edits(building), [url(103)])
})

test('board move: other columns, a ticket with no PRD and a permanent PRD leave the PRD alone', () => {
  const build = moveIo([
    [10, 'Ready'],
    [103, 'Ready'],
  ])
  move(build, { number: 103, column: 'Build' })
  assert.deepEqual(edits(build), [url(103)])

  const none = moveIo([[7, 'Backlog']])
  move(none, { number: 7, column: 'Ready' })
  assert.deepEqual(edits(none), [url(7)])

  const permanent = moveIo([[500, 'Backlog']], {
    'gh issue view': ([, , number]) => ({
      number: Number(number),
      url: url(number),
      body: 'PRD #384',
    }),
  })
  move(permanent, { number: 500, column: 'Ready' })
  assert.deepEqual(edits(permanent), [url(500)])
})

test('board move: a PRD that cannot be read warns, and the ticket stays moved', () => {
  const io = moveIo([[103, 'Backlog']], { 'gh api graphql': new Error('HTTP 502') })
  move(io, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(io), [url(103)])
  assert.ok(
    io.warnings.some((w) => /not checked/.test(w)),
    io.warnings.join('\n'),
  )
})

test('board move --json reports the PRD it moved; --dry-run writes nothing', () => {
  const cards = [
    [10, 'Backlog'],
    [101, 'Ready'],
    [102, 'Ready'],
    [103, 'Backlog'],
  ]
  const io = moveIo(cards)
  boardMove(io, {
    args: { numbers: [103], column: 'Ready', json: true, dryRun: false },
    config: CONFIG,
  })
  assert.equal(io.output.length, 1)
  assert.deepEqual(JSON.parse(io.output[0]).prd, { number: 10, column: 'Ready', moved: true })

  const dry = moveIo(cards)
  boardMove(dry, {
    args: { numbers: [103], column: 'Ready', json: false, dryRun: true },
    config: CONFIG,
  })
  assert.deepEqual(writeCalls(dry), [])
  assert.match(dry.output.join('\n'), /Would move the card of PRD #10 to Ready\./)
})

test("board move: a failed read of the ticket's parent warns, a 404 falls back to the body", () => {
  const parent = `gh api repos/${REPO}/issues/103/parent`
  const cards = [
    [10, 'Backlog'],
    [101, 'Ready'],
    [102, 'Ready'],
    [103, 'Backlog'],
  ]
  const failed = moveIo(cards, { [parent]: new Error('HTTP 502') })
  move(failed, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(failed), [url(103)])
  assert.ok(
    failed.warnings.some((w) => /not checked/.test(w)),
    failed.warnings.join('\n'),
  )

  const notFound = moveIo(cards, { [parent]: new Error('HTTP 404') })
  move(notFound, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(notFound), [url(103), url(10)])
})

test('followColumn: the rule on its own', () => {
  const cards = [
    { number: 10, column: 'Backlog' },
    { number: 101, column: 'Ready' },
  ]
  const tickets = [{ number: 101 }, { number: 102 }]
  const ask = (more) =>
    followColumn({ prd: 10, number: 102, column: 'Ready', cards, tickets, ...more })
  assert.equal(ask(), 'Ready')
  assert.equal(ask({ tickets: [{ number: 101 }] }), null, 'the ticket is not a sub-issue')
  assert.equal(ask({ cards: [{ number: 101, column: 'Define' }] }), null)
  assert.equal(ask({ cards: [{ number: 10, column: 'Ready' }, ...cards.slice(1)] }), null)
})

test('start: the PRD of the ticket goes to Build; a permanent PRD, a closed one or none does not', () => {
  const prdView = (state) => ({
    'gh issue view 12': { number: 12, url: url(12), state },
  })
  const io = startIo(prdView('OPEN'))
  start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.deepEqual(edits(io), [ISSUE_15.url, url(12)])
  assert.deepEqual(optionOf(io), ['O-Define', 'O-Build'])

  const closed = startIo(prdView('CLOSED'))
  start(closed, { args: { numbers: [15] }, config: CONFIG })
  assert.deepEqual(edits(closed), [ISSUE_15.url])

  const permanent = startIo({ 'gh issue view 15': { ...ISSUE_15, body: 'PRD #384\n' } })
  start(permanent, { args: { numbers: [15] }, config: CONFIG })
  assert.deepEqual(edits(permanent), [ISSUE_15.url])

  const orphan = startIo({ 'gh issue view 15': { ...ISSUE_15, body: 'Intent' } })
  start(orphan, { args: { numbers: [15] }, config: CONFIG })
  assert.deepEqual(edits(orphan), [ISSUE_15.url])
})

test('start --dry-run moves no card, nor the PRD one', () => {
  const io = startIo({ 'gh issue view 12': { number: 12, url: url(12), state: 'OPEN' } })
  start(io, { args: { numbers: [15], dryRun: true }, config: CONFIG })
  assert.deepEqual(edits(io), [])
})

const closeIoWith = (subs, { extra = {}, files = {} } = {}) =>
  fakeIo(
    {
      ...IDENTITY,
      ...BOARD_COLUMNS,
      ...workspaceGit(),
      ...NO_PARENT,
      'git fetch': '',
      'gh pr list': [],
      'gh issue close': '',
      'gh issue view 15': { number: 15, url: url(15), state: 'OPEN', body: 'PRD #12\n' },
      'gh issue view 12': { number: 12, url: url(12), state: 'OPEN' },
      'gh api --paginate': () => subs.map((s) => JSON.stringify(s)).join('\n'),
      ...extra,
    },
    { env: { GH_TOKEN: 'x' }, files },
  )
const closeIo = (subs, extra) => closeIoWith(subs, { extra })
const closes = (io) =>
  io.calls.map((call) => call.join(' ')).filter((call) => call.startsWith('gh issue close'))

test('close: the last open ticket of a PRD closes it and moves its card to Done', () => {
  const io = closeIo([
    { number: 14, id: 1, state: 'closed' },
    { number: 15, id: 2, state: 'open' },
  ])
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(io).length, 2)
  assert.match(closes(io)[1], /^gh issue close 12 .*--reason completed .*#15/)
  assert.deepEqual(edits(io), [url(15), url(12)])
  assert.deepEqual(optionOf(io), ['O-Done', 'O-Done'])
})

test('close: a PRD with another open ticket, a permanent PRD or a ticket outside it stays open', () => {
  const others = closeIo([
    { number: 15, id: 2, state: 'open' },
    { number: 16, id: 3, state: 'open' },
  ])
  close(others, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(others).length, 1)

  const permanent = closeIo([{ number: 15, id: 2, state: 'open' }], {
    'gh issue view 15': { number: 15, url: url(15), state: 'OPEN', body: 'PRD #390\n' },
  })
  close(permanent, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(permanent).length, 1)

  const outside = closeIo([{ number: 20, id: 9, state: 'open' }])
  close(outside, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(outside).length, 1)
})

test('close: a ticket the staging job already closed still closes its PRD; a closed PRD is not closed again', () => {
  const subs = [{ number: 15, id: 2, state: 'closed' }]
  const already = closeIo(subs, {
    'gh issue view 15': { number: 15, url: url(15), state: 'CLOSED', body: 'PRD #12\n' },
  })
  close(already, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(already).length, 1)
  assert.match(closes(already)[0], /^gh issue close 12 /)

  const prdClosed = closeIo(subs, {
    'gh issue view 12': { number: 12, url: url(12), state: 'CLOSED' },
  })
  close(prdClosed, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(prdClosed).length, 1)
  assert.equal(optionOf(prdClosed).at(-1), 'O-Done')
})

// Ticket 514: close 507 closed PRD #508 because the merge that made it permanent was not yet in master.
test('close: a PRD the merged PR makes permanent stays open, read from master once it is up to date', () => {
  const merged = `github:\n  repository: ${REPO}\nwork:\n  unorderedPrds: [384, 390, 12]\n`
  const files = { 'repo-main/project.yaml': merged }
  const io = closeIoWith([{ number: 15, id: 2, state: 'open' }], { files })
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(io).length, 1)

  // A main folder that cannot fast-forward keeps the loaded project.yaml, and close says so.
  const dirty = closeIoWith([{ number: 15, id: 2, state: 'open' }], {
    extra: workspaceGit({ mainStatus: ' M x\n' }),
    files,
  })
  close(dirty, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closes(dirty).length, 2)
  assert.ok(
    dirty.warnings.some((w) => /project\.yaml read when close started/.test(w)),
    dirty.warnings.join('\n'),
  )
})

test('close --dry-run writes nothing for the PRD', () => {
  const io = closeIo([{ number: 15, id: 2, state: 'open' }])
  close(io, { args: { numbers: [15], dryRun: true }, config: CONFIG })
  assert.deepEqual(writeCalls(io), [])
  assert.match(io.output.join('\n'), /Would run: gh issue close 12 /)
})

// Note 667: a product ticket (a help draft) says nothing about its PRD's card.
const subIssues = (subs) => ({
  [`gh api --paginate repos/${REPO}/issues/`]: () =>
    subs
      .map(([number, ...labels]) => JSON.stringify({ number, id: number, state: 'open', labels }))
      .join('\n'),
})

test('board move to Ready: a product ticket outside Ready does not hold its PRD', () => {
  const io = moveIo(
    [
      [10, 'Backlog'],
      [101, 'Ready'],
      [102, 'Backlog'],
      [103, 'Backlog'],
    ],
    subIssues([[101], [102, 'owner:product'], [103]]),
  )
  move(io, { number: 103, column: 'Ready' })
  assert.deepEqual(edits(io), [url(103), url(10)])
})

test('board move: a PRD with only product tickets left keeps its card where it is', () => {
  for (const [from, to] of [
    ['Backlog', 'Ready'],
    ['Ready', 'Backlog'],
  ]) {
    const io = moveIo(
      [
        [10, from],
        [103, from],
      ],
      subIssues([[103, 'owner:product']]),
    )
    move(io, { number: 103, column: to })
    assert.deepEqual(edits(io), [url(103)])
  }
})
