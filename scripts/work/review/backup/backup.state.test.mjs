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
  SOURCERY_RUNNING,
  sourceryCheck,
  sourceryReview,
} from '../review.test-support.mjs'

// Ticket 469: Sourcery's one round does not depend on CodeRabbit's request time, and its check
// states (skipped, failed, completed before a re-ask) are told apart.
async function run({ comments = [], checks, reviews = [], prLabels = [], wait = false, now }) {
  const responses = prResponses({ checks: [], issueComments: comments, prLabels })
  responses[`gh api ${REPO}/commits/${HEAD}/check-runs`] = lines(checks)
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines(reviews)
  responses[`gh api ${REPO}/pulls/7/comments`] = ''
  const io = fakeIo(responses, now && { now }) // the fake clock reads 2026-12-14 12:00 UTC unless given
  let error
  try {
    await review(io, { args: { numbers: [7], ...(wait && { wait }) }, config: CONFIG })
  } catch (caught) {
    error = caught
  }
  return { io, error, report: io.output.join('\n') }
}

const OVERDUE = request('workampo-dev', '2026-12-14T11:20:00Z') // 40 minutes before
const REASK = (at) => ({ ...request('workampo-dev', at), id: 12, body: '@sourcery-ai review' })
const DONE = { name: 'CodeRabbit', status: 'completed', conclusion: 'success' }
const NO_AI =
  'Stop: the person decides: split the PR, or keep it without an AI reviewer: then the person reviews it, with an extra pass of the reviewer subagent.'
const ASK = 'Stop: the person asks Sourcery, the backup reviewer (one round):'
const REVIEWED = /Sourcery, the backup reviewer, reviewed this PR \(its one round\)/
const LIMIT = {
  id: 5,
  user: CODERABBIT,
  created_at: '2026-12-14T11:21:00Z',
  updated_at: '2026-12-14T11:21:00Z',
  body: '> ## Review limit reached\n>\n> Next included review available in 41 minutes.',
}

test('review: a Sourcery review older than the latest CodeRabbit request still counts: its one round, no proposal', async () => {
  const { report } = await run({
    comments: [OVERDUE],
    checks: [DONE],
    reviews: [sourceryReview('2026-12-14T11:10:00Z')],
  })

  assert.match(report, REVIEWED)
  assert.ok(!report.includes(ASK))
  assert.doesNotMatch(report, /^Stop:/m)
})

test('review: a Sourcery check completed success before the CodeRabbit request counts too', async () => {
  const completed = { ...sourceryCheck(), completed_at: '2026-12-14T11:10:00Z' }
  const { report } = await run({ comments: [OVERDUE], checks: [DONE, completed] })

  assert.match(report, REVIEWED)
  assert.ok(!report.includes(ASK))
})

test('review: a re-ask by comment newer than its last review makes Sourcery pending again', async () => {
  const { report } = await run({
    comments: [OVERDUE, REASK('2026-12-14T11:50:00Z')],
    checks: [DONE, SOURCERY_RUNNING],
    reviews: [sourceryReview('2026-12-14T11:30:00Z')],
  })

  assert.match(report, /Sourcery still reviewing PR #7/)
  assert.doesNotMatch(report, REVIEWED)
})

test('review: a Sourcery check completed before the re-ask comment does not end the wait for it', async () => {
  const before = { ...sourceryCheck(), completed_at: '2026-12-14T11:40:00Z' }
  const { report } = await run({
    comments: [OVERDUE, REASK('2026-12-14T11:50:00Z')],
    checks: [DONE, before],
  })

  assert.match(report, /Sourcery still reviewing PR #7/)
  assert.doesNotMatch(report, REVIEWED)
})

const failed = (conclusion) => ({ ...sourceryCheck(conclusion, 'FAIL TITLE'), completed_at: null })
const DID_NOT = (conclusion) =>
  `Sourcery did not review this PR (its check: ${conclusion}), so this is not a clean round.`

for (const conclusion of ['failure', 'cancelled', 'timed_out', 'neutral', 'action_required'])
  test(`review: a Sourcery check ${conclusion} while asked says it did not review, then the no-AI-reviewer stop`, async () => {
    const { report, error } = await run({
      comments: [OVERDUE],
      prLabels: ['sourcery-review'],
      checks: [DONE, failed(conclusion)],
      wait: true,
    })

    assert.equal(error, undefined)
    assert.ok(report.split('\n').includes(DID_NOT(conclusion)))
    assert.ok(report.split('\n').includes(NO_AI))
    assert.doesNotMatch(report, /still reviewing/)
    assert.doesNotMatch(report, /FAIL TITLE/)
  })

test('review: a skipped Sourcery with the CodeRabbit limit as the cause ends with the no-AI-reviewer stop', async () => {
  const { report } = await run({
    comments: [LIMIT],
    prLabels: ['sourcery-review'],
    checks: [DONE, sourceryCheck('skipped', '⏭️ Skipped: over budget')],
  })

  assert.match(report, /Sourcery skipped this PR: "⏭️ Skipped: over budget"/)
  assert.ok(report.split('\n').includes(NO_AI))
})

test('review: a skipped Sourcery with CodeRabbit reviewed prints its line alone, with no stop', async () => {
  const { report } = await run({
    comments: [request('workampo-dev', '2026-12-14T11:55:00Z')],
    prLabels: ['sourcery-review'],
    checks: [DONE, sourceryCheck('skipped', '⏭️ Skipped: over budget')],
    reviews: [{ id: 1, user: CODERABBIT, submitted_at: '2026-12-14T11:58:00Z', body: 'ok' }],
  })

  assert.match(report, /Sourcery skipped this PR: "⏭️ Skipped: over budget"/)
  assert.doesNotMatch(report, /^Stop:/m)
})

test('review: a failed Sourcery with CodeRabbit reviewed prints its line alone, with no stop', async () => {
  const { report } = await run({
    prLabels: ['sourcery-review'],
    checks: [DONE, failed('failure')],
    reviews: [{ id: 1, user: CODERABBIT, submitted_at: '2026-12-14T11:58:00Z', body: 'ok' }],
  })

  assert.ok(report.split('\n').includes(DID_NOT('failure')))
  assert.doesNotMatch(report, /^Stop:/m)
})

// A CodeRabbit check completed `success` at or after the request answers it, with no new comment
// and no review (it edits its summary): no clock, no proposal.
const FINISHED = (at) => ({
  name: 'CodeRabbit',
  status: 'completed',
  conclusion: 'success',
  completed_at: at,
  output: { title: 'Finished', summary: 'SUMMARY' },
})
const ASKED_AT_10_06 = request('workampo-dev', '2026-12-14T10:06:00Z')

test('review: a CodeRabbit check success after the request answers it: no "still reviewing", no Sourcery, --wait ends', async () => {
  const { report, error, io } = await run({
    comments: [ASKED_AT_10_06],
    checks: [FINISHED('2026-12-14T10:16:00Z')],
    now: '2026-12-14T10:50:00Z',
    wait: true,
  })

  assert.equal(error, undefined)
  assert.equal(io.sleeps.length, 0)
  assert.match(report, /CodeRabbit round/)
  assert.doesNotMatch(report, /still reviewing|Sourcery|not a clean round/)
})

test('review: a CodeRabbit check success before the request does not answer it: still the overdue proposal', async () => {
  const { report } = await run({
    comments: [ASKED_AT_10_06],
    checks: [FINISHED('2026-12-14T10:00:00Z')],
    now: '2026-12-14T10:50:00Z',
  })

  assert.match(report, /CodeRabbit has not answered the review asked at 2026-12-14 10:06 UTC/)
  assert.ok(report.includes(ASK))
})

test('review: a failed Sourcery check with no label and no comment (it removes its label) still says it did not review, with no new proposal', async () => {
  const { report } = await run({ comments: [OVERDUE], checks: [DONE, failed('failure')] })

  assert.ok(report.split('\n').includes(DID_NOT('failure')))
  assert.ok(report.split('\n').includes(NO_AI))
  assert.ok(!report.includes(ASK))
})

test('review: a CodeRabbit check success titled "Manual review required" after the request is no answer: the overdue proposal', async () => {
  const manual = {
    ...FINISHED('2026-12-14T10:16:00Z'),
    output: { title: 'Review skipped: manual review required for this OSS repository' },
  }
  const { report } = await run({
    comments: [ASKED_AT_10_06],
    checks: [manual],
    now: '2026-12-14T10:46:00Z',
  })

  assert.match(report, /CodeRabbit has not answered the review asked at 2026-12-14 10:06 UTC/)
  assert.ok(report.includes(ASK))
})
