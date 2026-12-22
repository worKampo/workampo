import assert from 'node:assert/strict'
import { test } from 'node:test'
import { retriesClose, verdictFor } from './observation-check.mjs'
import {
  buildComment,
  healthSignal,
  sentrySignal,
  uptimeSignal,
} from './observation-check.signals.mjs'

// `pnpm work pr` removes pr:more when it prepares the last PR, before that PR merges: the window of
// an earlier part must not close the ticket while a PR of its branch is open. The open PR is read
// only when the ticket would close, and a read that fails throws, so nothing closes on a guess.

const HEALTH = 'https://app.example.com/health'
const deploy = { sha: 'bbb', deployedAt: '2026-11-19T10:00:00Z', from: 'aaa', newerShas: [] }
const clean = {
  sentry: sentrySignal({ issues: [] }, deploy.sha),
  uptime: uptimeSignal(
    {
      response: {
        stat: 'ok',
        monitors: [{ url: `${HEALTH}/`, status: 2, custom_uptime_ranges: '100.000' }],
      },
    },
    HEALTH,
  ),
  health: healthSignal({ sha: 'bbb' }, { deploy, descends: () => false }),
}
const OPEN = { state: 'open', labels: [] }
const LAST_PR = { number: 77, url: 'https://github.com/o/r/pull/77', ref: 'feature/15-x' }
const reads = (pr) => {
  const calls = []
  const openPr = () => {
    calls.push('openPr')
    if (pr instanceof Error) throw pr
    return pr
  }
  return { calls, openPr }
}

test('a clean window on a ticket with an open PR says it stays open and does not close it', () => {
  const { calls, openPr } = reads(LAST_PR)
  const { step, body } = verdictFor(
    { issue: OPEN, action: 'judge' },
    { deploy, signals: clean, openPr },
  )
  assert.equal(step, 'comment')
  assert.match(body, /stays open/)
  assert.doesNotMatch(body, /Closing/)
  assert.deepEqual(calls, ['openPr'])
})

test('a clean window with no open PR closes as always', () => {
  const { openPr } = reads(null)
  const verdict = verdictFor({ issue: OPEN, action: 'judge' }, { deploy, signals: clean, openPr })
  assert.deepEqual(verdict, { step: 'close', body: buildComment(deploy, clean) })
})

test('an open PR that cannot be read throws before the verdict is written', () => {
  const { openPr } = reads(new Error('HTTP 502'))
  assert.throws(
    () => verdictFor({ issue: OPEN, action: 'judge' }, { deploy, signals: clean, openPr }),
    /HTTP 502/,
  )
})

test('the open PR is read only when the ticket would close', () => {
  const more = reads(LAST_PR)
  const MORE = { ...OPEN, labels: [{ name: 'pr:more' }] }
  verdictFor({ issue: MORE, action: 'judge' }, { deploy, signals: clean, openPr: more.openPr })
  verdictFor({ issue: OPEN, action: 'skip' }, { deploy, signals: clean, openPr: more.openPr })
  assert.deepEqual(more.calls, [])
})

test('a clean verdict left without a close is not retried while a PR of the ticket is open', () => {
  assert.equal(retriesClose({ issue: OPEN, action: 'close' }, reads(LAST_PR).openPr), false)
  assert.equal(retriesClose({ issue: OPEN, action: 'close' }, reads(null).openPr), true)
  const failing = reads(new Error('HTTP 502')).openPr
  assert.throws(() => retriesClose({ issue: OPEN, action: 'close' }, failing), /HTTP 502/)
  const skipped = reads(LAST_PR)
  assert.equal(retriesClose({ issue: OPEN, action: 'skip' }, skipped.openPr), false)
  assert.deepEqual(skipped.calls, [])
})
