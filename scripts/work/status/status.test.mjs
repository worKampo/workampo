import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextStep } from '../board.mjs'
import { COMMENTS, CONFIG, commentsOf, fakeIo, PROGRESS, PRS } from '../work-test-support.mjs'
import { help } from './status.mjs'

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
