import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from '../review.mjs'
import {
  CODERABBIT,
  CONFIG,
  fakeIo,
  HEAD,
  lines,
  prResponses,
  REPO,
  request,
} from '../review.test-support.mjs'

test('review: a pending CodeRabbit check without --wait says it is still reviewing', async () => {
  const io = fakeIo(prResponses({ checks: [{ name: 'CodeRabbit', status: 'in_progress' }] }))

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.match(io.output.join('\n'), /CodeRabbit still reviewing PR #7\..*--wait/)
  assert.equal(io.sleeps.length, 0)
})

test('review: a missing check counts as pending', async () => {
  const io = fakeIo(prResponses({ checks: [] }))

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.match(io.output.join('\n'), /CodeRabbit still reviewing PR #7/)
})

test('review: a commit status named CodeRabbit is read when there is no check run', async () => {
  const io = fakeIo(
    prResponses({ checks: [], statuses: [{ context: 'CodeRabbit', state: 'success' }] }),
  )

  await review(io, { args: { numbers: [7] }, config: CONFIG })

  assert.match(io.output.join('\n'), /CodeRabbit round 2/)
})

test('review: --wait re-checks every 30 s until the check completes', async () => {
  const states = ['queued', 'in_progress', 'completed']
  const responses = prResponses()
  responses[`gh api ${REPO}/commits/${HEAD}/check-runs`] = () =>
    lines([{ name: 'CodeRabbit', status: states.shift() }])
  const io = fakeIo(responses, { now: '2026-12-03T10:10:00Z' })

  await review(io, { args: { numbers: [7], wait: true }, config: CONFIG })

  assert.deepEqual(io.sleeps, [30_000, 30_000])
  assert.match(io.output.at(-1), /CodeRabbit round 2/)
})

// The check of the head completed in an earlier round: a review asked for since then is waited for.
test('review: --wait waits for CodeRabbit to answer a review asked after its last one', async () => {
  const asked = {
    id: 8,
    user: { login: 'workampo-dev', type: 'User' },
    created_at: '2026-12-03T10:00:00Z',
    body: '@coderabbitai review',
  }
  const ack = (body) => ({
    id: 9,
    user: CODERABBIT,
    created_at: '2026-12-03T10:00:05Z',
    updated_at: '2026-12-03T10:03:00Z',
    body,
  })
  const answers = [
    [asked, ack('Revisaré los cambios del PR.')],
    [asked, ack('Revisaré los cambios del PR.\n\nReview finished.')],
  ]
  const responses = prResponses()
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines([
    { id: 1, user: CODERABBIT, submitted_at: '2026-12-02T09:00:00Z', body: 'first' },
  ])
  responses[`gh api ${REPO}/issues/7/comments`] = () =>
    lines(answers.length > 1 ? answers.shift() : answers[0])
  const io = fakeIo(responses, { now: '2026-12-03T10:10:00Z' })

  await review(io, { args: { numbers: [7], wait: true }, config: CONFIG })

  assert.deepEqual(io.sleeps, [30_000])
  assert.match(io.output.join('\n'), /CodeRabbit still reviewing PR #7/)
})

const finished = (at) => ({
  id: 9,
  user: CODERABBIT,
  created_at: at,
  updated_at: '2026-12-03T10:03:00Z',
  body: 'Action performed\n\nReview finished.',
})

for (const [name, comments, reviews, isWaiting] of [
  ['an untrusted request is ignored', [request('someone', '2026-12-03T10:00:00Z')], [], false],
  [
    'an answer in the same second as the request counts',
    [request('workampo-dev', '2026-12-03T10:00:00Z'), finished('2026-12-03T10:00:00Z')],
    [],
    false,
  ],
  [
    'an answer listed before it in the same second does not count',
    [finished('2026-12-03T10:00:00Z'), request('workampo-agents[bot]', '2026-12-03T10:00:00Z')],
    [],
    true,
  ],
  [
    'a rate limit notice ends it',
    [
      request('workampo-dev', '2026-12-03T10:00:00Z'),
      { ...finished('2026-12-03T10:00:05Z'), body: '## Rate limit exceeded' },
    ],
    [],
    false,
  ],
  [
    'only the last request counts',
    [
      request('workampo-dev', '2026-12-03T09:00:00Z'),
      finished('2026-12-03T09:00:05Z'),
      request('workampo-agents[bot]', '2026-12-03T10:00:00Z'),
    ],
    [],
    true,
  ],
  [
    'a CodeRabbit reply in a thread after the request is not the answer',
    [request('workampo-dev', '2026-12-03T10:00:00Z')],
    [{ id: 2, user: CODERABBIT, submitted_at: '2026-12-03T10:01:00Z', body: '' }],
    true,
  ],
])
  test(`review: a review request, ${name}`, async () => {
    const responses = prResponses()
    responses[`gh api ${REPO}/pulls/7/reviews`] = lines(reviews)
    responses[`gh api ${REPO}/issues/7/comments`] = lines(comments)
    const io = fakeIo(responses, { now: '2026-12-03T10:10:00Z' })

    await review(io, { args: { numbers: [7] }, config: CONFIG })

    assert.equal(/CodeRabbit still reviewing PR #7/.test(io.output.join('\n')), isWaiting)
  })

test('review: --wait gives up after 20 minutes', async () => {
  const io = fakeIo(prResponses({ checks: [{ name: 'CodeRabbit', status: 'queued' }] }))

  const waiting = review(io, { args: { numbers: [7], wait: true }, config: CONFIG })

  await assert.rejects(waiting, /still pending on PR #7 after 20 minutes/)
  assert.equal(io.sleeps.length, 39)
})

test('review: a pending CodeQL check is waited for; a missing one is not', async () => {
  const pending = fakeIo(
    prResponses({
      checks: [
        { name: 'CodeRabbit', status: 'completed' },
        { name: 'CodeQL', status: 'in_progress' },
      ],
    }),
  )
  const missing = fakeIo(prResponses())

  await review(pending, { args: { numbers: [7] }, config: CONFIG })
  await review(missing, { args: { numbers: [7] }, config: CONFIG })

  assert.match(pending.output.join('\n'), /CodeQL still reviewing PR #7/)
  assert.match(missing.output.join('\n'), /CodeRabbit round 2/)
})
