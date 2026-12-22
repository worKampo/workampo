import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextStep } from '../board/board.ticket-fields.mjs'
import { orderResponses, prd } from '../start/start.test-support.mjs'
import { CONFIG2, foldersOf, technicalPrd } from '../start/start.two-folders.test-support.mjs'
import { fakeIo } from '../test-support/fake-io.mjs'
import {
  BOARD,
  COMMENTS,
  CONFIG,
  commentsOf,
  ISSUES,
  PROGRESS,
  PRS,
} from '../test-support/fixtures.mjs'
import { help, status } from './status.mjs'

const KEYS = [
  'branch',
  'column',
  'done',
  'lane',
  'next',
  'number',
  'openQuestions',
  'pr',
  'size',
  'step',
  'title',
  'total',
  'waitingForHuman',
]
const board = () =>
  fakeIo({
    'gh issue list': ISSUES,
    'gh pr list': PRS,
    'gh project item-list': { items: BOARD },
    'git for-each-ref': '',
    [COMMENTS]: commentsOf(ISSUES),
  })

test('status --json: compact, with exactly the listed ticket keys', () => {
  for (const numbers of [[], [12]]) {
    const io = board()
    status(io, { args: { numbers, json: true, dryRun: false }, config: CONFIG })
    assert.equal(io.output.length, 1)
    assert.ok(!io.output[0].includes('\n'), 'one line, no indentation')
    const out = JSON.parse(io.output[0])
    assert.deepEqual(Object.keys(out).sort(), ['boardRead', 'folders', 'tickets', 'warnings'])
    assert.equal(out.boardRead, true)
    assert.ok(out.tickets.length > 0)
    for (const ticket of out.tickets) assert.deepEqual(Object.keys(ticket).sort(), KEYS)
  }
})

test('status --json: pr is its number and CI summary, or null', () => {
  const io = board()
  status(io, { args: { numbers: [], json: true, dryRun: false }, config: CONFIG })
  const { tickets } = JSON.parse(io.output[0])
  assert.deepEqual(tickets.find((t) => t.number === 12).pr, { number: 40, ci: 'passing' })
  assert.equal(tickets.find((t) => t.number === 9).pr, null)
})

test('help shows the next step from .work/PROGRESS.md or the PR "Progress" comment', () => {
  assert.equal(nextStep(PROGRESS), 'wave 2 (T2, T5)')
  assert.equal(nextStep('# Progress\nStep: x'), null)

  const local = fakeIo(
    { 'git branch --show-current': 'feature/9-automation\n' },
    { files: { '.work/PROGRESS.md': PROGRESS } },
  )
  help(local, CONFIG)
  assert.match(local.output[0], /Ticket #9 · next: wave 2 \(T2, T5\)/)

  const fromPr = fakeIo({
    'git branch --show-current': 'feature/12-invite-by-email\n',
    'gh pr view feature/12-invite-by-email': { number: 40 },
    [COMMENTS]: commentsOf(PRS),
  })
  help(fromPr, CONFIG)
  assert.match(fromPr.output[0], /Ticket #12 · next: person verifies/)

  const master = fakeIo({ 'git branch --show-current': 'master\n' })
  help(master, CONFIG)
  assert.doesNotMatch(master.output[0], /Ticket #/)
})

test('status --json: boardRead is false when the board cannot be read', () => {
  const io = fakeIo({
    'gh issue list': ISSUES,
    'gh pr list': PRS,
    'gh project item-list': new Error('HTTP 403'),
    'git for-each-ref': '',
    [COMMENTS]: commentsOf(ISSUES),
  })
  status(io, { args: { numbers: [], json: true, dryRun: false }, config: CONFIG })
  assert.ok(!io.output[0].includes('\n'))
  assert.equal(JSON.parse(io.output[0]).boardRead, false)
})

// Ticket 450 decision 10: status groups the tickets by lane and lists the ticket folders.
// Ticket #9 is under the technical PRD #380, ticket #12 under the product PRD #55.
const R = CONFIG2.github.repository
const laneBoard = (folders, { items = BOARD, overrides = {} } = {}) => {
  const { responses, files } = foldersOf(folders)
  return fakeIo(
    {
      'gh issue list': ISSUES,
      'gh pr list': PRS,
      'gh project item-list': { items },
      'git for-each-ref': '',
      [COMMENTS]: commentsOf(ISSUES),
      ...orderResponses({ openPrds: [technicalPrd(380), prd(55)], subIssues: {} }),
      [`gh api repos/${R}/issues/9/parent`]: '380\n',
      [`gh api repos/${R}/issues/12/parent`]: '55\n',
      ...responses,
      ...overrides,
    },
    { files },
  )
}
const NINE = {
  ticket: { branch: 'feature/9-automation' },
  occupants: { 9: { state: 'OPEN', prd: 380 } },
}
const statusOf = (io, json = false) =>
  status(io, { args: { numbers: [], json, dryRun: false }, config: CONFIG2 })

test('status --json: each ticket has its lane and the folders say which ticket they hold', () => {
  const io = laneBoard({ ...NINE, ticket2: { branch: 'master' } })
  statusOf(io, true)
  const out = JSON.parse(io.output[0])
  assert.equal(out.tickets.find((t) => t.number === 9).lane, 'technical')
  assert.equal(out.tickets.find((t) => t.number === 12).lane, 'product')
  assert.deepEqual(out.folders, [
    { name: 'ticket', ticket: 9 },
    { name: 'ticket2', ticket: null },
  ])
  assert.deepEqual(Object.keys(out).sort(), ['boardRead', 'folders', 'tickets', 'warnings'])
})

test('status --json: a ticket with no PRD is in the product lane', () => {
  const io = laneBoard(NINE, {
    overrides: { [`gh api repos/${R}/issues/12/parent`]: new Error('HTTP 404') },
  })
  statusOf(io, true)
  assert.equal(JSON.parse(io.output[0]).tickets.find((t) => t.number === 12).lane, 'product')
})

test('status --json: a parent read that fails other than with a 404 is a warning, never silence', () => {
  const io = laneBoard(NINE, {
    overrides: { [`gh api repos/${R}/issues/9/parent`]: new Error('HTTP 500') },
  })
  statusOf(io, true)
  const out = JSON.parse(io.output[0])
  assert.equal(out.tickets.find((t) => t.number === 9).lane, 'product')
  assert.ok(
    out.warnings.some((w) => /no se pudo leer el carril de #9.*500/.test(w)),
    out.warnings.join('\n'),
  )
})

test('status: the tickets in progress are grouped under the technical lane, then the product lane', () => {
  const io = laneBoard({ ...NINE, ticket2: { branch: 'master' } })
  statusOf(io)
  const lines = io.output.join('\n').split('\n')
  const technical = lines.findIndex((l) => /^Carril técnico/.test(l))
  const product = lines.findIndex((l) => /^Carril de producto/.test(l))
  assert.ok(technical >= 0 && product > technical, lines.join('\n'))
  assert.match(lines.slice(technical, product).join('\n'), /#9\b/)
  assert.doesNotMatch(lines.slice(technical, product).join('\n'), /#12\b/)
  assert.match(lines.slice(product).join('\n'), /#12\b/)
})

test('status: a lane with nothing in progress shows a dash', () => {
  const io = laneBoard(NINE, { items: [BOARD[0]], overrides: { 'gh pr list': [] } })
  statusOf(io)
  assert.match(io.output.join('\n'), /^Carril de producto[^\n]*\n\s*—/m)
})

test('status: one line per ticket folder with its name and #N, libre, or what is missing', () => {
  const free = laneBoard({ ...NINE, ticket2: { branch: 'master' } })
  statusOf(free)
  assert.match(free.output.join('\n'), /\bticket\b[^\n]*#9/)
  assert.match(free.output.join('\n'), /\bticket2\b[^\n]*libre/)
  const missing = laneBoard(NINE)
  statusOf(missing)
  assert.match(missing.output.join('\n'), /\bticket2\b[^\n]*falta: pnpm work start crea la carpeta/)
})

test('status: an existing folder on a detached HEAD is libre, not missing', () => {
  const io = laneBoard({ ...NINE, ticket2: { branch: '' } })
  statusOf(io)
  const text = io.output.join('\n')
  assert.match(text, /\bticket2\b[^\n]*libre/)
  assert.doesNotMatch(text, /falta/)
})

const withPrdIssue = () => {
  const issues = [
    ...ISSUES,
    {
      number: 380,
      title: '[PRD] Harness y flujo',
      url: 'https://github.com/worKampo/workampo/issues/380',
      labels: [{ name: 'type:prd' }, { name: 'lane:technical' }],
      body: '',
    },
  ]
  const item = { status: 'Build', content: { type: 'Issue', number: 380, repository: R } }
  return {
    items: [...BOARD, item],
    overrides: { 'gh issue list': issues, [COMMENTS]: commentsOf(issues) },
  }
}

test('status --json: a PRD in progress takes the lane of its own labels, not its parent', () => {
  const io = laneBoard(NINE, withPrdIssue())
  statusOf(io, true)
  assert.equal(JSON.parse(io.output[0]).tickets.find((t) => t.number === 380).lane, 'technical')
})

test('status --json: a ticket whose PRD just closed takes the lane from the PRD labels', () => {
  const io = laneBoard(NINE, {
    overrides: {
      ...orderResponses({ openPrds: [prd(55)], subIssues: {} }),
      [`gh api repos/${R}/issues/380 --jq [.labels[].name]`]: '["type:prd","lane:technical"]',
    },
  })
  statusOf(io, true)
  const { tickets, warnings } = JSON.parse(io.output[0])
  assert.equal(tickets.find((t) => t.number === 9).lane, 'technical')
  assert.deepEqual(warnings, [])
})

test('status: unreadable PRDs or folders still print, with a visible warning and its reason', () => {
  const io = laneBoard(NINE, {
    overrides: {
      [`gh api --paginate repos/${R}/issues?`]: new Error('HTTP 500\nmore'),
      'git rev-parse --path-format=absolute --git-common-dir': new Error('fatal: no repo\nmore'),
    },
  })
  statusOf(io)
  const text = io.output.join('\n')
  assert.match(text, /#9\b/)
  assert.match(text, /Aviso: no se pudieron leer los PRD abiertos[^\n]*: HTTP 500$/m)
  assert.match(text, /Aviso: no se pudieron leer las carpetas de ticket: fatal: no repo$/m)
  const json = laneBoard(NINE, {
    overrides: { [`gh api --paginate repos/${R}/issues?`]: new Error('HTTP 500') },
  })
  statusOf(json, true)
  assert.equal(JSON.parse(json.output[0]).warnings.length, 1)
})
