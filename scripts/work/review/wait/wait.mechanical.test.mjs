import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from '../review.mjs'
import { CONFIG, fakeIo, prResponses, REPO } from '../review.test-support.mjs'
import { poll, reviewChecks } from './wait.mjs'

// ADR-0106: a mechanical move (label `mechanical`) waits for its CI checks instead of CodeRabbit.
const LABELS = `gh api ${REPO}/pulls/7 --jq [.labels[]?.name]`
const EVENTS = `gh api ${REPO}/issues/7/events`
const LABELLED = '2026-12-22T10:00:00Z'
const AFTER = '2026-12-22T10:00:05Z'
const target = { repository: 'worKampo/workampo', number: 7 }
const labelled = (names) => ({ [LABELS]: names, [EVENTS]: `2026-12-20T09:00:00Z\n${LABELLED}\n` })

test('a PR labelled mechanical waits for its CI checks, not for a CodeRabbit check that never comes', () => {
  const mechanical = (checks) =>
    fakeIo({ ...prResponses({ checks }), ...labelled('type:chore,mechanical\n') })
  const done = (name, conclusion = 'success') => ({
    name,
    status: 'completed',
    conclusion,
    started_at: AFTER,
  })
  const running = [
    { name: 'check', status: 'in_progress' },
    { name: 'CodeRabbit', status: 'in_progress' },
    { name: 'Sourcery review', status: 'in_progress' },
    done('e2e'),
    { ...done('check-pr', 'cancelled'), id: 1 },
    { ...done('check-pr'), id: 2 },
  ]

  assert.deepEqual(reviewChecks(mechanical([]), target).pending, ['check', 'e2e', 'check-pr'])
  assert.deepEqual(reviewChecks(mechanical(running), target).pending, ['check'])
  assert.deepEqual(
    reviewChecks(mechanical([done('check'), done('e2e'), done('check-pr')]), target).pending,
    [],
  )
  const replaced = [done('check'), done('e2e'), { ...done('check-pr', 'cancelled'), id: 3 }]
  assert.deepEqual(reviewChecks(mechanical(replaced), target).pending, ['check-pr'])
  const beforeLabel = { ...done('check-pr'), started_at: '2026-12-22T09:59:00Z' }
  assert.deepEqual(
    reviewChecks(mechanical([done('check'), done('e2e'), beforeLabel]), target).pending,
    ['check-pr'],
  )
  const unknownTime = fakeIo({
    ...prResponses({ checks: [done('check'), done('e2e'), done('check-pr')] }),
    [LABELS]: 'mechanical\n',
    [EVENTS]: '',
  })
  assert.deepEqual(reviewChecks(unknownTime, target).pending, ['check-pr'])
  assert.throws(
    () => reviewChecks(mechanical([done('check-pr', 'failure')]), target),
    /CI job check-pr ended failure/,
  )
})

test('a mechanical PR is never asked a CodeRabbit review in the poll', () => {
  const io = fakeIo({ ...prResponses({ checks: [] }), ...labelled('mechanical\n') })
  const config = { github: { machineAccount: 'agent' }, work: { noCustomers: true } }
  const state = poll(io, { ...target, config, trusted: [] })

  assert.deepEqual([state.asked, state.notice], [null, null])
  assert.ok(!io.calls.some((call) => call.join(' ').includes('comments')))
  assert.ok(state.reviews.length > 0, 'a review it already has is still reported')
})

test('any other PR still waits for CodeRabbit', () => {
  const labelled = fakeIo({ ...prResponses({ checks: [] }), [LABELS]: 'type:chore\n' })
  const unread = fakeIo(prResponses({ checks: [] }))

  assert.deepEqual(reviewChecks(labelled, target).pending, ['CodeRabbit'])
  assert.deepEqual(reviewChecks(unread, target).pending, ['CodeRabbit'])
})

test('pnpm work review on a mechanical PR reports with no CodeRabbit round', async () => {
  const checks = ['check', 'e2e', 'check-pr'].map((name) => ({
    name,
    status: 'completed',
    conclusion: 'success',
    started_at: AFTER,
  }))
  const io = fakeIo({ ...prResponses({ checks }), ...labelled('mechanical\n') })
  await review(io, { args: { numbers: [7], wait: true }, config: CONFIG })

  assert.doesNotMatch(io.output.join('\n'), /still reviewing|@coderabbitai/)
})
