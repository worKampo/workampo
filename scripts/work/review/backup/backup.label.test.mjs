// With the label sourcery-review the PR is on Sourcery: CodeRabbit is neither asked nor
// waited for, until Sourcery says it cannot review.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  AT,
  boxComment,
  requestPosts,
  run,
} from '../../coderabbit/trigger-poll/trigger-poll.test-support.mjs'
import {
  SOURCERY,
  SOURCERY_RUNNING,
  sourceryCheck,
  sourceryReview,
} from '../review.test-support.mjs'

const CODERABBIT_SKIPPED = {
  name: 'CodeRabbit',
  status: 'completed',
  conclusion: 'skipped',
  output: { title: 'Review skipped: manual review required for this OSS repository' },
}
const labelled = (sourcery, more = {}) => ({
  prLabels: ['sourcery-review'],
  checks: [CODERABBIT_SKIPPED, sourcery].filter(Boolean),
  ...more,
})

test('review: with sourcery-review it waits for Sourcery and never asks CodeRabbit', async () => {
  for (const sourcery of [null, SOURCERY_RUNNING]) {
    const { io, report } = await run(labelled(sourcery))

    assert.deepEqual(requestPosts(io), [])
    assert.match(report, /Sourcery still reviewing PR #7/)
    assert.doesNotMatch(report, /CodeRabbit still reviewing/)
  }
})

test('review: after Sourcery reviewed, CodeRabbit is not asked and no step is left for the person', async () => {
  const { io, report } = await run(labelled(sourceryCheck(), { reviews: [sourceryReview(AT(5))] }))

  assert.deepEqual(requestPosts(io), [])
  assert.match(report, /Sourcery, the backup reviewer, reviewed this PR/)
  assert.doesNotMatch(report, /still reviewing|has not been asked/)
})

test('review: Sourcery cannot review (check skipped): CodeRabbit is asked and waited for again', async () => {
  const { io, report } = await run(labelled(sourceryCheck('skipped', '⏭️ Skipped')))

  assert.equal(requestPosts(io).length, 1)
  assert.match(report, /CodeRabbit still reviewing PR #7/)
})

test('review: Sourcery cannot review (too large, no check): CodeRabbit is asked, not Sourcery waited', async () => {
  const tooLarge = {
    id: 33,
    user: SOURCERY,
    created_at: AT(10),
    body: 'Sorry, your pull request is larger than the review limit of 150,000 diff characters',
  }
  const { io, report } = await run(labelled(null, { others: [tooLarge] }))

  assert.equal(requestPosts(io).length, 1)
  assert.match(report, /CodeRabbit still reviewing PR #7/)
  assert.doesNotMatch(report, /Sourcery still reviewing/)
})

test('review: a CodeRabbit review that arrives by itself on a labelled PR is listed as always', async () => {
  const own = {
    id: 50,
    user: boxComment().user,
    submitted_at: AT(3),
    body: '**Actionable comments posted: 0**',
  }
  const { io, report } = await run(
    labelled(sourceryCheck(), { reviews: [sourceryReview(AT(5)), own] }),
  )

  assert.deepEqual(requestPosts(io), [])
  assert.match(report, /CodeRabbit round 1/)
})

test('review: Sourcery removed the label once it reviewed: CodeRabbit is still not asked', async () => {
  const { io, report } = await run(
    labelled(sourceryCheck('skipped', 'Skipped'), {
      prLabels: [],
      reviews: [sourceryReview(AT(5))],
    }),
  )

  assert.deepEqual(requestPosts(io), [])
  assert.doesNotMatch(report, /still reviewing|has not been asked/)
})

test('review: a skipped check or a too-large comment older than the label does not answer it', async () => {
  const old = { ...sourceryCheck('skipped', 'Skipped'), completed_at: AT(30) }
  const tooLarge = {
    id: 33,
    user: SOURCERY,
    created_at: AT(30),
    body: 'Your pull request is larger than the review limit of 150,000 diff characters',
  }
  const events = [{ event: 'labeled', label: { name: 'sourcery-review' }, created_at: AT(10) }]
  const { io, report } = await run(labelled(old, { others: [tooLarge], events }))

  assert.deepEqual(requestPosts(io), [])
  assert.match(report, /Sourcery still reviewing PR #7/)
})

test('review: when the label events cannot be read it stops and asks nothing', async () => {
  const { io, error } = await run(
    labelled(sourceryCheck('skipped', 'Skipped'), { events: new Error('HTTP 502') }),
  )

  assert.match(error?.message ?? '', /HTTP 502/)
  assert.deepEqual(requestPosts(io), [])
})
