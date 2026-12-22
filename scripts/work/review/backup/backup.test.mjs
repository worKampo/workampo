import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from '../review.mjs'
import {
  CODERABBIT,
  CONFIG,
  fakeIo,
  HEAD,
  lines,
  NOW,
  prResponses,
  REPO,
  request,
  sourceryCheck,
  sourceryReview,
} from '../review.test-support.mjs'

const askedAt = (at, login = 'workampo-dev') => request(login, at)

// A PR whose CodeRabbit review was asked at some time (the fake clock reads 2026-12-14 12:00 UTC):
// what review() printed and how it ended.
async function backupRun({
  comments = [],
  checks = [{ name: 'CodeRabbit', status: 'completed' }],
  reviews = [],
  inline = [],
  prLabels = [],
  labels,
  wait = false,
  extra = {},
  advance = false,
}) {
  // checks and reviews may be functions of the number of sleeps so far (one poll each).
  const responses = prResponses({
    checks: [],
    issueComments: comments,
    prLabels,
    ...(labels && { labels }),
  })
  const at = (value, io) => lines(typeof value === 'function' ? value(io.sleeps.length) : value)
  let io
  responses[`gh api ${REPO}/commits/${HEAD}/check-runs`] = () => at(checks, io)
  responses[`gh api ${REPO}/pulls/7/reviews`] = () => at(reviews, io)
  responses[`gh api ${REPO}/pulls/7/comments`] = lines(inline)
  responses[`gh api --method POST ${REPO}/pulls/7/comments/301/replies`] = '{}'
  io = fakeIo(responses)
  // The clock moves 30 s with each sleep, so a long wait crosses the 30 minutes.
  if (advance) io.now = () => new Date(Date.parse(NOW) + io.sleeps.length * 30_000)
  let error
  try {
    const args = { numbers: [7], ...(wait && { wait }), ...extra }
    await review(io, { args, config: CONFIG })
  } catch (caught) {
    error = caught
  }
  return { io, error, report: io.output.join('\n') }
}

// Ticket 469: when CodeRabbit is down or does not answer, review proposes Sourcery, once.
// T1 of #469: the tests marked inside flip in T2; the others already pass and guard today's lines.

const OVERDUE = '2026-12-14T11:20:00Z' // 40 minutes before the fake now (12:00 UTC)
const RECENT = '2026-12-14T11:45:00Z' // 15 minutes before
const NOT_CLEAN = /not a clean round/
const ASK = 'Stop: the person asks Sourcery, the backup reviewer (one round):'
const LABEL = 'gh pr edit 7 --repo worKampo/workampo --add-label sourcery-review'
const COMMAND = '@sourcery-ai review'
const THEN = 'Then: pnpm work review 7 --wait'
const DECIDES = /^Stop: the person decides:/m
const NO_SOURCERY = /Sourcery/
const NO_AI =
  'Stop: the person decides: split the PR, or keep it without an AI reviewer: then the person reviews it, with an extra pass of the reviewer subagent.'

const proposes = (report) => {
  assert.match(report, NOT_CLEAN)
  assert.ok(report.includes(ASK))
  const rows = report.split('\n')
  assert.ok(rows.includes(LABEL), 'the label command alone on its line')
  assert.ok(rows.includes(COMMAND), 'the comment alone on its line')
  assert.ok(rows.includes(THEN))
  assert.ok(rows.indexOf(ASK) < rows.indexOf(LABEL))
  assert.ok(rows.indexOf(LABEL) < rows.indexOf(COMMAND))
  assert.ok(rows.indexOf(COMMAND) < rows.indexOf(THEN))
}

test('review: E1 CodeRabbit asked 40 minutes ago and silent: not a clean round, with the request time and Sourcery to ask', async () => {
  const { report, error } = await backupRun({ comments: [askedAt(OVERDUE)] })

  assert.equal(error, undefined)
  assert.match(report, /CodeRabbit has not answered the review asked at 2026-12-14 11:20 UTC/)
  assert.match(report, /30 minutes/)
  proposes(report)
})

test('review: E1 an App request counts as the asker too', async () => {
  const { report } = await backupRun({
    comments: [askedAt(OVERDUE, 'workampo-agents[bot]')],
  })

  proposes(report)
})

test('review: E1 with --wait the overdue CodeRabbit ends the wait: no 20-minute failure, the proposal printed', async () => {
  const { report, error, io } = await backupRun({
    comments: [askedAt(OVERDUE)],
    wait: true,
  })

  assert.equal(error, undefined)
  assert.equal(io.sleeps.length, 0)
  proposes(report)
})

test('review: CodeRabbit asked 15 minutes ago is not overdue: no proposal, and --wait keeps waiting', async () => {
  const plain = await backupRun({ comments: [askedAt(RECENT)] })
  const waiting = await backupRun({ comments: [askedAt(RECENT)], wait: true })

  assert.match(plain.report, /CodeRabbit still reviewing PR #7/)
  assert.doesNotMatch(plain.report, NO_SOURCERY)
  assert.match(String(waiting.error), /still pending on PR #7 after 31 minutes/)
  assert.equal(waiting.io.sleeps.length, 61)
  assert.doesNotMatch(waiting.report, NO_SOURCERY)
})

test('review: E1 --wait started 15 minutes after the request waits past 20 minutes and ends with the proposal', async () => {
  const { report, error, io } = await backupRun({
    comments: [askedAt(RECENT)],
    wait: true,
    advance: true,
  })

  assert.equal(error, undefined)
  assert.equal(io.sleeps.length, 30)
  proposes(report)
})

test('review: E1 --wait started at the request still reaches the proposal', async () => {
  const { report, error } = await backupRun({
    comments: [askedAt('2026-12-14T12:00:00Z')],
    wait: true,
    advance: true,
  })

  assert.equal(error, undefined)
  proposes(report)
})

for (const conclusion of ['failure', 'timed_out', 'cancelled'])
  test(`review: E1 a CodeRabbit check concluded ${conclusion} is proposed at once, with no 30-minute wait`, async () => {
    const { report, error } = await backupRun({
      comments: [askedAt(RECENT)],
      checks: [{ name: 'CodeRabbit', status: 'completed', conclusion }],
      wait: true,
    })

    assert.equal(error, undefined)
    assert.match(report, /CodeRabbit's check failed/)
    proposes(report)
  })

test('review: CodeRabbit not asked yet (manual review required) proposes no Sourcery', async () => {
  const manual = {
    name: 'CodeRabbit',
    status: 'completed',
    conclusion: 'skipped',
    output: {
      title: 'Review skipped: manual review required for this OSS repository',
    },
  }
  const { report } = await backupRun({ checks: [manual] })

  assert.match(report, /CodeRabbit has not been asked to review/)
  assert.doesNotMatch(report, NO_SOURCERY)
})

test('review: a review request from an account that is not trusted starts no clock', async () => {
  const { report } = await backupRun({
    comments: [askedAt(OVERDUE, 'someone')],
  })

  assert.match(report, /PR #7 · head \w+ · CodeRabbit round 0/)
  assert.doesNotMatch(report, NO_SOURCERY)
  assert.doesNotMatch(report, NOT_CLEAN)
})

const notice = (body) => ({
  id: 5,
  user: CODERABBIT,
  created_at: '2026-12-14T11:21:00Z',
  updated_at: '2026-12-14T11:21:00Z',
  body,
})

for (const [cause, body] of [
  ['a bot', '> ## Review skipped\n>\n> Bot user detected.'],
  ['an unknown notice', 'Review skipped: auto reviews are paused on this repository.'],
])
  test(`review: asked and overdue, but the cause is ${cause}: today's lines, no Sourcery`, async () => {
    const { report } = await backupRun({
      comments: [askedAt(OVERDUE), notice(body)],
    })

    assert.match(report, /CodeRabbit (skipped|reached|did not review)/)
    assert.doesNotMatch(report, NO_SOURCERY)
  })

test('review: E1 an unknown notice older than the overdue request answered an earlier one: Sourcery proposed', async () => {
  const earlier = {
    ...notice('Review skipped: auto reviews are paused on this repository.'),
    created_at: '2026-12-14T11:10:00Z',
    updated_at: '2026-12-14T11:10:00Z',
  }
  const { report } = await backupRun({ comments: [earlier, askedAt(OVERDUE)] })

  assert.doesNotMatch(report, /auto reviews are paused/)
  proposes(report)
})

// E5: the plan limit proposes Sourcery at once, on any size, with no 30-minute wait.
const LIMIT = `> ## Review limit reached\n>\n> You've used all free OSS reviews for now.\n> Next included review available in 41 minutes.`
const LIMIT_CHECK = {
  name: 'CodeRabbit',
  status: 'completed',
  conclusion: 'neutral',
  output: { title: 'Review rate limited', summary: 'LIMIT SUMMARY' },
}
const LIMIT_SAID = /CodeRabbit reached its free review limit/
const SIZE_LINES = /not needed|skip CodeRabbit/

for (const size of ['size:M', 'size:L'])
  test(`review: E5 the limit comment on ${size} proposes Sourcery at once, keeping the cause line`, async () => {
    const { report, error } = await backupRun({
      comments: [notice(LIMIT)],
      labels: [size, 'type:chore'],
      wait: true,
    })

    assert.equal(error, undefined)
    assert.match(report, LIMIT_SAID)
    assert.match(report, /CodeRabbit can be asked again after 2026-12-14 12:02 UTC/)
    assert.match(report, NOT_CLEAN)
    assert.ok(report.includes(ASK))
    proposes(report)
    assert.doesNotMatch(report, SIZE_LINES)
  })

test('review: E5 the limit told only by the check run "Review rate limited" proposes Sourcery too', async () => {
  const { report } = await backupRun({ checks: [LIMIT_CHECK], labels: ['size:S', 'type:chore'] })

  assert.match(report, LIMIT_SAID)
  proposes(report)
  assert.doesNotMatch(report, SIZE_LINES)
  assert.doesNotMatch(report, /LIMIT SUMMARY/)
})

test('review: E5 the limit with a Sourcery review already there proposes nothing again', async () => {
  const { report } = await backupRun({
    comments: [notice(LIMIT)],
    checks: [{ name: 'CodeRabbit', status: 'completed' }, sourceryCheck()],
    reviews: [sourceryReview('2026-12-14T11:55:00Z')],
    labels: ['size:L', 'type:chore'],
  })

  assert.match(report, LIMIT_SAID)
  assert.match(report, /its one round/)
  assert.doesNotMatch(report, /^Stop:/m)
  assert.ok(!report.includes(LABEL))
  assert.ok(!report.split('\n').includes(COMMAND))
})

test('review: E2 CodeRabbit answers in time: nothing about Sourcery', async () => {
  const answered = {
    id: 9,
    user: CODERABBIT,
    created_at: '2026-12-14T11:20:05Z',
    updated_at: '2026-12-14T11:30:00Z',
    body: 'Action performed\n\nReview finished.',
  }
  const { report, error } = await backupRun({
    comments: [askedAt(OVERDUE), answered],
    checks: [{ name: 'CodeRabbit', status: 'completed', conclusion: 'success' }],
    wait: true,
  })

  assert.equal(error, undefined)
  assert.match(report, /CodeRabbit round/)
  assert.doesNotMatch(report, NO_SOURCERY)
})

test('review: E3 too many files: no AI reviewer, the person decides, Sourcery is not proposed', async () => {
  const files = notice(
    '> [!WARNING]\n> ## Review skipped\n>\n> Too many files!\n>\n> This PR contains 112 files, which is 12 over the limit of 100.',
  )
  const { report } = await backupRun({ comments: [askedAt(OVERDUE), files] })

  assert.ok(report.split('\n').includes(NO_AI))
  assert.match(report, /^Stop: the person decides:.*split the PR/m)
  assert.match(report, DECIDES)
  assert.doesNotMatch(report, NO_SOURCERY)
})

const FAILED = { name: 'CodeRabbit', status: 'completed', conclusion: 'failure' }

test('review: a failed CodeRabbit check but a review with body after the request: nothing about Sourcery', async () => {
  const reviews = [{ id: 1, user: CODERABBIT, submitted_at: '2026-12-14T11:30:00Z', body: 'ok' }]
  const { report } = await backupRun({ comments: [askedAt(OVERDUE)], checks: [FAILED], reviews })

  assert.match(report, /PR #7 · head \w+ · CodeRabbit round 1/)
  assert.doesNotMatch(report, NO_SOURCERY)
})

test('review: a failed CodeRabbit check with no request and no CodeRabbit review is proposed', async () => {
  const { report, error } = await backupRun({ checks: [FAILED], wait: true })

  assert.equal(error, undefined)
  assert.match(report, /CodeRabbit's check failed/)
  proposes(report)
})

test('review: the clock is re-read on every poll: a request 25 minutes old turns into the proposal during --wait', async () => {
  const { report, error, io } = await backupRun({
    comments: [askedAt('2026-12-14T11:35:00Z')],
    wait: true,
    advance: true,
  })

  assert.equal(error, undefined)
  assert.ok(io.sleeps.length >= 9 && io.sleeps.length <= 12)
  assert.match(report, /CodeRabbit has not answered the review asked at 2026-12-14 11:35 UTC/)
  proposes(report)
})

test('review: E3 too many files with --wait ends the wait with the no-AI-reviewer decision, no Sourcery', async () => {
  const files = notice(
    '> ## Review skipped\n>\n> Too many files!\n>\n> This PR contains 112 files, which is 12 over the limit of 100.',
  )
  const { report, error } = await backupRun({ comments: [askedAt(OVERDUE), files], wait: true })

  assert.equal(error, undefined)
  assert.ok(report.split('\n').includes(NO_AI))
  assert.doesNotMatch(report, NO_SOURCERY)
})
