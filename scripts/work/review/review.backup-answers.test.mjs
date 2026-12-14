import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from './review.mjs'
import {
  CODERABBIT,
  CONFIG,
  fakeIo,
  HEAD,
  lines,
  prResponses,
  REPO,
  request,
} from './review.test-support.mjs'

// Ticket 469, PR review round 1: when CodeRabbit counts as down or at its limit, which notices are
// over, and what the wait does meanwhile. The fake clock reads 2026-12-14 12:00 UTC.
async function run({
  comments = [],
  checks = [],
  statuses = [],
  reviews = [],
  files,
  wait = false,
}) {
  const responses = prResponses({ checks: [], statuses, issueComments: comments, files })
  responses[`gh api ${REPO}/commits/${HEAD}/check-runs`] = lines(checks)
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines(reviews)
  responses[`gh api ${REPO}/pulls/7/comments`] = ''
  const io = fakeIo(responses)
  let error
  try {
    await review(io, { args: { numbers: [7], ...(wait && { wait }) }, config: CONFIG })
  } catch (caught) {
    error = caught
  }
  return { io, error, report: io.output.join('\n') }
}

const ASK = 'Stop: the person asks Sourcery, the backup reviewer (one round):'
const NO_AI =
  'Stop: the person decides: split the PR, or keep it without an AI reviewer: then the person reviews it, with an extra pass of the reviewer subagent.'
const RECENT = request('workampo-dev', '2026-12-14T11:45:00Z') // 15 minutes before
const OVERDUE = request('workampo-dev', '2026-12-14T11:20:00Z') // 40 minutes before
const failed = (completed_at) => ({
  name: 'CodeRabbit',
  status: 'completed',
  conclusion: 'failure',
  completed_at,
})
const notice = (body, at) => ({ id: 5, user: CODERABBIT, created_at: at, updated_at: at, body })
const LIMIT = '> ## Review limit reached\n>\n> Next included review available in 41 minutes.'

test('review: a CodeRabbit check failed before the latest request is what the request asks again: it is waited for', async () => {
  const { report } = await run({ comments: [RECENT], checks: [failed('2026-12-14T11:40:00Z')] })

  assert.match(report, /CodeRabbit still reviewing PR #7/)
  assert.ok(!report.includes(ASK))
})

test('review: a CodeRabbit check failed after the latest request proposes Sourcery at once', async () => {
  const { report } = await run({ comments: [RECENT], checks: [failed('2026-12-14T11:50:00Z')] })

  assert.match(report, /CodeRabbit's check failed/)
  assert.ok(report.includes(ASK))
})

for (const state of ['failure', 'error'])
  test(`review: a CodeRabbit commit status "${state}" with no check run proposes Sourcery`, async () => {
    const status = { context: 'CodeRabbit', state, updated_at: '2026-12-14T11:50:00Z' }
    const { report } = await run({ comments: [RECENT], statuses: [status] })

    assert.match(report, /CodeRabbit's check failed/)
    assert.ok(report.includes(ASK))
  })

test('review: --wait with CodeRabbit down and CodeQL still running ends at once with the proposal', async () => {
  const codeql = { name: 'CodeQL', status: 'in_progress' }
  const { report, error, io } = await run({ comments: [OVERDUE], checks: [codeql], wait: true })

  assert.equal(error, undefined)
  assert.deepEqual(io.sleeps, [])
  assert.match(report, /CodeQL still reviewing PR #7; the next run waits for it\./)
  assert.ok(report.includes(ASK))
})

test('review: --wait with the limit told only by a comment and no CodeRabbit check on the head proposes Sourcery at once', async () => {
  const limit = notice(LIMIT, '2026-12-14T11:50:00Z')
  const { report, error, io } = await run({ comments: [RECENT, limit], wait: true })

  assert.equal(error, undefined)
  assert.deepEqual(io.sleeps, [])
  assert.match(report, /CodeRabbit reached its free review limit/)
  assert.ok(report.includes(ASK))
})

for (const [cause, body, said] of [
  ['a limit', LIMIT, /review limit/],
  ['"manual review required"', 'Review skipped: manual review required', /not been asked/],
])
  test(`review: ${cause} notice older than a request CodeRabbit answered with its finished check is over`, async () => {
    const finished = {
      name: 'CodeRabbit',
      status: 'completed',
      conclusion: 'success',
      completed_at: '2026-12-14T11:30:00Z',
      output: { title: 'Finished' },
    }
    const { report } = await run({
      comments: [notice(body, '2026-12-14T11:00:00Z'), OVERDUE],
      checks: [finished],
    })

    assert.match(report, /PR #7 · head \w+ · CodeRabbit round 0/)
    assert.doesNotMatch(report, said)
    assert.ok(!report.includes(ASK))
  })

test('review: CodeRabbit down on a PR over 100 reviewable files: no Sourcery, the stop without an AI reviewer', async () => {
  const files = Array.from({ length: 101 }, (_, i) => `scripts/file-${i}.mjs`)
  const { report } = await run({ comments: [OVERDUE], files })

  assert.match(
    report,
    /This PR has 101 reviewable files, more than 100: Sourcery skips large PRs too\./,
  )
  assert.ok(report.split('\n').includes(NO_AI))
  assert.ok(!report.includes(ASK))
})
