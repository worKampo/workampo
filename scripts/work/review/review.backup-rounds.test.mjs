import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from './review.mjs'
import {
  CONFIG,
  fakeIo,
  HEAD,
  lines,
  NOW,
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
// Nothing of Sourcery's text beyond location, severity and title is ever printed.
const PRIVATE = /Detail\.|Hey - I've found|SOURCERY SUMMARY|HIDDEN SOURCERY/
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
  // Sourcery runs for two polls; its review appears with its check, not before.
  const checks = (polls) => [CODERABBIT_DONE, polls < 2 ? SOURCERY_RUNNING : sourceryCheck()]
  const reviews = (polls) => (polls < 2 ? [] : [sourceryReview('2026-12-14T11:55:00Z')])
  const { error, io, report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    prLabels: ['sourcery-review'],
    wait: true,
    checks,
    reviews,
    inline: [SOURCERY_INLINE],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(error, undefined)
    assert.deepEqual(io.sleeps, [30_000, 30_000])
    assert.match(report, THREAD)
    assert.doesNotMatch(report, new RegExp(SOURCERY_PROMPT))
    assert.doesNotMatch(report, /Prompt for AI Agents|```/)
    assert.doesNotMatch(report, PRIVATE)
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
    assert.doesNotMatch(report, PRIVATE)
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
    assert.doesNotMatch(report, PRIVATE)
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
    assert.doesNotMatch(report, PRIVATE)
    assert.ok(!report.includes(LABEL))
    assert.ok(!report.split('\n').includes('@sourcery-ai review'))
  })
})

const done = [CODERABBIT_DONE, sourceryCheck()]
const REVIEWED = [sourceryReview('2026-12-14T11:55:00Z')]
const APP = { login: 'workampo-agents[bot]', type: 'Bot' }
const OTHER = {
  ...SOURCERY_INLINE,
  id: 303,
  path: 'a.mjs',
  line: 3,
  body: '**🟠 High · Check the id**\n\nDetail.',
}

test('review: a Sourcery thread answered by the App leaves the list; the others stay', async () => {
  const reply = { id: 302, in_reply_to_id: 301, user: APP }
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    checks: done,
    reviews: REVIEWED,
    inline: [SOURCERY_INLINE, reply, OTHER],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, /303 a\.mjs:3 · Sourcery · High · Check the id$/m)
    assert.doesNotMatch(report, THREAD)
    assert.doesNotMatch(report, PRIVATE)
  })
})

test('review: a comment by sourcery-ai[bot] that is not of type Bot is not listed', async () => {
  const impostor = { ...OTHER, id: 304, user: { login: 'sourcery-ai[bot]', type: 'User' } }
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    checks: done,
    reviews: REVIEWED,
    inline: [SOURCERY_INLINE, impostor],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, THREAD)
    assert.doesNotMatch(report, /^304 /m)
  })
})

test('review: --reply on a Sourcery thread posts "Fixed in" on that thread', async () => {
  const extra = { reply: '301', commit: 'C0F6638', text: 'the check is awaited' }
  const { io, error } = await backupRun({
    comments: [ASKED_CODERABBIT],
    checks: done,
    reviews: REVIEWED,
    inline: [SOURCERY_INLINE],
    extra,
  })

  // Guard: already green today, it must stay so.
  assert.equal(error, undefined)
  const posts = io.calls.filter((call) => call.includes('POST'))
  assert.equal(posts.length, 1)
  assert.ok(posts[0].includes(`${REPO}/pulls/7/comments/301/replies`))
  assert.equal(posts[0].at(-1), 'body=Fixed in C0F6638: the check is awaited')
})

test('review: E4 CodeRabbit overdue but Sourcery reviewed: its not-a-clean-round line, no Stop, no proposal', async () => {
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    checks: done,
    reviews: REVIEWED,
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, /CodeRabbit has not answered the review asked at 2026-12-14 11:20 UTC/)
    assert.match(report, /not a clean round/)
    assert.match(report, /its one round/)
    assert.doesNotMatch(report, /^Stop:/m)
    assert.ok(!report.includes(LABEL))
    assert.ok(!report.split('\n').includes('@sourcery-ai review'))
  })
})

test('review: a Sourcery check completed success after the request, with no review body and no label, counts as reviewed', async () => {
  const completed = { ...sourceryCheck(), completed_at: '2026-12-14T11:50:00Z' }
  const { report, error } = await backupRun({
    comments: [ASKED_CODERABBIT],
    checks: [CODERABBIT_DONE, completed],
    wait: true,
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(error, undefined)
    assert.match(report, /Sourcery, the backup reviewer, reviewed this PR \(its one round\)/)
    assert.doesNotMatch(report, STILL)
    assert.doesNotMatch(report, /^Stop:/m)
  })
})

test('review: a long multi-line Sourcery check title is quoted on one line of at most 160 characters', async () => {
  const title = `⏭️ Skipped: ${'x'.repeat(300)}\nSECOND TITLE LINE`
  const { report } = await backupRun({
    comments: [ASKED_CODERABBIT],
    prLabels: ['sourcery-review'],
    checks: [CODERABBIT_DONE, sourceryCheck('skipped', title)],
  })

  // T1 of #469: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    const quoted = report.match(/Sourcery skipped this PR: "([^"\n]*)"/)
    assert.ok(quoted)
    assert.ok(quoted[1].length <= 160)
    assert.doesNotMatch(report, /SECOND TITLE LINE/)
  })
})
