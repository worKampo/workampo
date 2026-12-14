import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from './review.mjs'
import {
  CONFIG,
  fakeIo,
  HEAD,
  lines,
  prResponses,
  REPO,
  request,
  SOURCERY_INLINE,
  SOURCERY_PROMPT,
  SOURCERY_RUNNING,
  sourceryCheck,
  sourceryReview,
} from './review.test-support.mjs'

const askedAt = (at, login = 'workampo-dev') => request(login, at)

// A PR whose CodeRabbit review was asked at some time (the fake clock reads 2026-12-14 12:00 UTC):
// what review() printed and how it ended.
async function backupRun({
  comments = [],
  checks = [{ name: 'CodeRabbit', status: 'completed' }],
  reviews = [],
  inline = [],
  prLabels = [],
  wait = false,
  checkRuns,
}) {
  const responses = prResponses({ checks, issueComments: comments, prLabels })
  responses[`gh api ${REPO}/pulls/7/reviews`] =
    typeof reviews === 'function' ? () => lines(reviews()) : lines(reviews)
  responses[`gh api ${REPO}/pulls/7/comments`] = lines(inline)
  if (checkRuns) responses[`gh api ${REPO}/commits/${HEAD}/check-runs`] = checkRuns
  const io = fakeIo(responses)
  let error
  try {
    await review(io, { args: { numbers: [7], ...(wait && { wait }) }, config: CONFIG })
  } catch (caught) {
    error = caught
  }
  return { io, error, report: io.output.join('\n') }
}
const sourceryAsked = (at, { login = 'workampo-dev', body = '@sourcery-ai review' } = {}) => ({
  ...askedAt(at, login),
  id: 12,
  body,
})

// Ticket 469: waiting for Sourcery, listing its threads, its one round.
// T1 of #469: the tests marked inside flip in T2; the others already pass and guard today's lines.

const OVERDUE = '2026-12-14T11:20:00Z' // 40 minutes before the fake now (12:00 UTC)
const STILL = /Sourcery still reviewing PR #7/
const ASK = 'Stop: the person asks Sourcery, the backup reviewer (one round):'
const LABEL = 'gh pr edit 7 --repo worKampo/workampo --add-label sourcery-review'
const THREAD =
  /301 scripts\/work\/review\/wait\.mjs:42 · Sourcery · Medium · Wait for the check before reading the reviews/
const ASKED_CODERABBIT = askedAt(OVERDUE)
const CODERABBIT_DONE = {
  name: 'CodeRabbit',
  status: 'completed',
  conclusion: 'success',
}

test('review: E1 the label sourcery-review on the PR and no check yet: Sourcery still reviewing, not the proposal again', async () => {
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    prLabels: ['sourcery-review'],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, STILL)
    assert.doesNotMatch(report, new RegExp(ASK))
    assert.doesNotMatch(report, /CodeRabbit still reviewing/)
  })
})

for (const phrase of ['@sourcery-ai review', '@sourceryai review'])
  for (const login of ['workampo-dev', 'workampo-agents[bot]'])
    test(`review: E1 a trusted comment "${phrase}" by ${login} asks Sourcery: still reviewing`, async () => {
      const { report } = await backupRun({
        comments: [
          ASKED_CODERABBIT,
          sourceryAsked('2026-12-14T11:50:00Z', { login, body: phrase }),
        ],
      })

      // T1 of #469: flips in T2 (replace assert.throws with its body)
      assert.throws(() => {
        assert.match(report, STILL)
        assert.doesNotMatch(report, new RegExp(ASK))
      })
    })

test('review: a "@sourcery-ai review" comment from an untrusted account does not ask Sourcery', async () => {
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT, sourceryAsked('2026-12-14T11:50:00Z', { login: 'someone' })],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.doesNotMatch(report, STILL)
    assert.ok(report.includes(ASK))
  })
})

test('review: E1 --wait waits for Sourcery every 30 s and fails after 20 minutes as for CodeRabbit', async () => {
  const { error, io, report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    prLabels: ['sourcery-review'],
    checks: [CODERABBIT_DONE, SOURCERY_RUNNING],
    wait: true,
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(String(error), /still pending on PR #7 after 20 minutes/)
    assert.equal(io.sleeps.length, 39)
    assert.ok(io.sleeps.every((ms) => ms === 30_000))
    assert.match(report, STILL)
  })
})

test('review: E1 --wait waits for Sourcery even when CodeRabbit is overdue, and then lists its threads without its prompt', async () => {
  const states = [SOURCERY_RUNNING, SOURCERY_RUNNING, sourceryCheck()]
  // Sourcery's review appears with its check: not before.
  const submitted = () => (states.length === 0 ? [sourceryReview('2026-12-14T11:55:00Z')] : [])
  const { error, io, report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    prLabels: ['sourcery-review'],
    wait: true,
    reviews: submitted,
    inline: [SOURCERY_INLINE],
    checkRuns: () => lines([CODERABBIT_DONE, states.shift() ?? sourceryCheck()]),
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(error, undefined)
    assert.deepEqual(io.sleeps, [30_000, 30_000])
    assert.match(report, THREAD)
    assert.doesNotMatch(report, new RegExp(SOURCERY_PROMPT))
    assert.doesNotMatch(report, /Prompt for AI Agents|```/)
  })
})

test('review: Sourcery asked and its check not completed after a review without body: still reviewing', async () => {
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT, sourceryAsked('2026-12-14T11:50:00Z')],
    checks: [CODERABBIT_DONE, SOURCERY_RUNNING],
    reviews: [sourceryReview('2026-12-14T11:55:00Z', '')],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, STILL)
  })
})

test('review: a Sourcery review older than the request does not answer it', async () => {
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT, sourceryAsked('2026-12-14T11:50:00Z')],
    checks: [CODERABBIT_DONE, SOURCERY_RUNNING],
    reviews: [sourceryReview('2026-12-14T10:00:00Z')],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, STILL)
  })
})

test('review: E4 a Sourcery review with body exists: it reviewed, its one round, never proposed again', async () => {
  const { report, error } = await backupRun({
    comments: [ASKED_CODERABBIT],
    checks: [CODERABBIT_DONE, sourceryCheck()],
    reviews: [sourceryReview('2026-12-14T11:55:00Z')],
    inline: [SOURCERY_INLINE],
    wait: true,
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(error, undefined)
    assert.match(report, /Sourcery, the backup reviewer, reviewed this PR \(its one round\)/)
    assert.doesNotMatch(report, new RegExp(ASK))
    assert.ok(!report.includes(LABEL))
    assert.ok(!report.split('\n').includes('@sourcery-ai review'))
    assert.match(report, THREAD)
  })
})

test('review: a Sourcery check concluded skipped names it, is not a clean round and leaves the PR without an AI reviewer', async () => {
  const title = '⏭️ Skipped: the diff is over the size budget'
  const { report, error } = await backupRun({
    comments: [ASKED_CODERABBIT],
    prLabels: ['sourcery-review'],
    checks: [CODERABBIT_DONE, sourceryCheck('skipped', title)],
    wait: true,
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(error, undefined)
    assert.ok(report.includes(`Sourcery skipped this PR: "${title}"`))
    assert.match(report, /not a clean round/)
    assert.ok(
      report
        .split('\n')
        .includes(
          'Stop: the person decides: split the PR, or keep it without an AI reviewer: then the person reviews it, with an extra pass of the reviewer subagent.',
        ),
    )
    assert.doesNotMatch(report, STILL)
    assert.doesNotMatch(report, /SOURCERY SUMMARY/)
  })
})
