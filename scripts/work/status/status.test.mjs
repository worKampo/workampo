import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextStep } from '../board.mjs'
import {
  BOARD,
  COMMENTS,
  CONFIG,
  commentsOf,
  fakeIo,
  ISSUES,
  PROGRESS,
  PRS,
  TODO,
} from '../work-test-support.mjs'
import { help, status } from './status.mjs'

// Ticket 291: a short, compact --json an agent can read without paying for the progress text.
const KEYS = [
  'branch',
  'column',
  'done',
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

test('status --json: compact, with exactly the listed ticket keys', TODO, () => {
  for (const numbers of [[], [12]]) {
    const io = board()
    status(io, { args: { numbers, json: true, dryRun: false }, config: CONFIG })
    assert.equal(io.output.length, 1)
    assert.ok(!io.output[0].includes('\n'), 'one line, no indentation')
    const out = JSON.parse(io.output[0])
    assert.deepEqual(Object.keys(out).sort(), ['boardRead', 'tickets'])
    assert.equal(out.boardRead, true)
    assert.ok(out.tickets.length > 0)
    for (const ticket of out.tickets) assert.deepEqual(Object.keys(ticket).sort(), KEYS)
  }
})

test('status --json: pr is its number and CI summary, or null', TODO, () => {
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

test('status --json: boardRead is false when the board cannot be read', TODO, () => {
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
