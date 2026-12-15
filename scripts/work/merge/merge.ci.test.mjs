import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GREEN, mergeIo, merges, runMerge, SUITES } from './merge.test-support.mjs'

// Only the latest attempt of each check decides: a cancelled workflow run that a later run of the
// same commit replaced does not block, while a latest run that is pending or failed still does.

const suite = (id, { conclusion, count = 1 }) => ({
  id,
  app: { slug: 'github-actions' },
  status: 'completed',
  conclusion,
  latest_check_runs_count: count,
})
const run = ([id, suiteId], { status = 'completed', conclusion = 'success' } = {}) => ({
  id,
  name: 'check-pr',
  app: { slug: 'github-actions' },
  status,
  conclusion,
  check_suite: { id: suiteId },
})
const others = GREEN.filter((c) => c.name !== 'check-pr')
const withRuns = (runs, suites) => mergeIo({ checks: [...others, ...runs], suites })

test('a cancelled check-pr suite followed by a successful one on the same SHA merges', async () => {
  const io = withRuns(
    [run([30, 3], { conclusion: 'cancelled' }), run([40, 4])],
    [...SUITES, suite(3, { conclusion: 'cancelled' }), suite(4, { conclusion: 'success' })],
  )
  const out = await runMerge(io)
  assert.doesNotMatch(out, /CI is not green/)
  assert.ok(merges(io), out)
})

test('the check runs are read with every attempt, so a superseded one can be told apart', async () => {
  const io = withRuns([run([40, 4])], [...SUITES, suite(4, { conclusion: 'success' })])
  await runMerge(io)
  const read = io.calls.map((c) => c.join(' ')).find((c) => c.includes('/check-runs'))
  assert.match(read, /check-runs\?filter=all\b/)
})

test('a latest run that failed or is pending still blocks, whatever came before it', async () => {
  const failed = withRuns(
    [run([30, 3]), run([40, 4], { conclusion: 'cancelled' })],
    [...SUITES, suite(3, { conclusion: 'success' }), suite(4, { conclusion: 'cancelled' })],
  )
  const outFailed = await runMerge(failed)
  assert.match(outFailed, /CI is not green.*check-pr \(cancelled\)/)
  assert.ok(!merges(failed), outFailed)

  const pending = withRuns(
    [run([30, 3], { conclusion: 'cancelled' }), run([40, 4], { status: 'in_progress' })],
    [
      ...SUITES,
      suite(3, { conclusion: 'cancelled' }),
      { ...suite(4, { conclusion: null }), status: 'in_progress' },
    ],
  )
  const outPending = await runMerge(pending)
  assert.match(outPending, /CI is not green.*check-pr \(in_progress\)/)
  assert.ok(!merges(pending), outPending)
})

test('a cancelled suite with a run no later success replaced still blocks', async () => {
  const lone = { ...run([31, 3], { conclusion: 'cancelled' }), name: 'e2e' }
  const io = withRuns(
    [run([30, 3], { conclusion: 'cancelled' }), lone, run([40, 4])],
    [
      ...SUITES,
      suite(3, { conclusion: 'cancelled', count: 2 }),
      suite(4, { conclusion: 'success' }),
    ],
  )
  const out = await runMerge(io)
  assert.match(out, /CI is not green.*e2e \(cancelled\)/)
  assert.ok(!merges(io), out)

  // A suite whose runs could not all be read is not taken as replaced.
  const unread = withRuns(
    [run([30, 3], { conclusion: 'cancelled' }), run([40, 4])],
    [
      ...SUITES,
      suite(3, { conclusion: 'cancelled', count: 2 }),
      suite(4, { conclusion: 'success' }),
    ],
  )
  const outUnread = await runMerge(unread)
  assert.match(outUnread, /CI is not green.*github-actions suite \(cancelled\)/)
  assert.ok(!merges(unread), outUnread)
})

test('a required context replaced by a later run is still required by name', async () => {
  const io = mergeIo({
    checks: [...others, { ...run([30, 3], { conclusion: 'cancelled' }), name: 'other' }],
    suites: [...SUITES, suite(3, { conclusion: 'cancelled' })],
  })
  const out = await runMerge(io)
  assert.match(out, /check-pr \(missing\)/)
  assert.ok(!merges(io), out)
})
