import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from '../review.mjs'
import { CODERABBIT, CONFIG, fakeIo, HEAD, lines, REPO, request } from '../review.test-support.mjs'

// Ticket 500, E2 in `review` (the fake clock reads 2026-12-14 12:00 UTC): CodeRabbit ignores a bot's
// request, so in the no-customers mode the machine account comments `@coderabbitai review` once per
// run when no request was made (and once more after a limit notice that ran out); a trusted edit of
// CodeRabbit's "Trigger review" box comment is a request for the wait and the backup reviewer.
// Outside the mode the person ticks and nothing is posted. The App ticks and posts nothing.

import {
  APP,
  AT,
  boxResponses,
  checks,
  edit,
  LOGIN,
  MACHINE,
  ON,
  PERSON,
  pairs,
  patches,
  REVIEW,
  requestPosts,
  run,
  withMachineToken,
  withTokenFile,
} from '../../coderabbit/trigger-poll/trigger-poll.test-support.mjs'

test('E2: in the mode, review asks the review as the machine account when no request was made', async () => {
  const { io, error, report } = await run()
  assert.equal(error, undefined)
  assert.equal(requestPosts(io).length, 1)
  assert.equal(
    requestPosts(io)[0].text,
    `gh api --method POST ${REPO}/issues/7/comments -f body=${REVIEW}`,
  )
  assert.equal(requestPosts(io)[0].env.GH_TOKEN, MACHINE)
  assert.deepEqual(patches(io), [])
  assert.match(report, /Asked CodeRabbit's review on PR #7 as the machine account workampo-agent/)
  assert.match(report, /CodeRabbit still reviewing PR #7/)
})

test('E2: the token is only in the env of the check and of the comment, never in args, output or input', async () => {
  const { io, report } = await run()
  assert.deepEqual(
    withMachineToken(io).map((p) => p.text.split(' ').slice(0, 3).join(' ')),
    ['gh api --include', 'gh api --method'],
  )
  assert.equal(checks(io).length, 1)
  const seen = [report, ...io.calls.map((c) => c.join(' ')), ...pairs(io).map((p) => p.input ?? '')]
  assert.ok(!seen.join('\n').includes(MACHINE))
})

test('E2: the author of the PR is read as the App, with no token, before the account comments', async () => {
  const { io } = await run()
  const all = pairs(io).map((p) => p.text)
  const read = all.indexOf(`gh api ${REPO}/pulls/7 --jq .user.login`)
  assert.ok(read >= 0, all.join('\n'))
  assert.equal(pairs(io)[read].env, undefined)
  assert.ok(read < all.findIndex((t) => t.includes(`body=${REVIEW}`)))
})

test('E2: with --wait every poll looks, but the request is made once', async () => {
  const done = {
    name: 'CodeRabbit',
    status: 'completed',
    conclusion: 'success',
    completed_at: AT(0),
  }
  const responses = boxResponses({})
  let io
  responses[`gh api ${REPO}/commits/${HEAD}/check-runs`] = () =>
    lines(io.sleeps.length ? [done] : [{ name: 'CodeRabbit', status: 'in_progress' }])
  io = fakeIo(responses)
  withTokenFile(io)
  await review(io, { args: { numbers: [7], wait: true }, config: ON })
  assert.equal(io.sleeps.length, 1)
  assert.equal(requestPosts(io).length, 1)
  assert.equal(checks(io).length, 1)
})

test('E2: --dry-run says it would comment as the machine account, posts nothing and reads no token', async () => {
  const { io, report, touched } = await run({ args: { numbers: [7], dryRun: true } })
  assert.deepEqual(requestPosts(io), [])
  assert.deepEqual(patches(io), [])
  assert.match(report, /Would comment @coderabbitai review on PR #7 as the machine account\./)
  assert.deepEqual(touched, [])
  assert.deepEqual(checks(io), [])
})

for (const [name, config] of [
  ['the mode off', { ...ON, work: {} }],
  ['no work config and no machine account', CONFIG],
])
  test(`E2: outside the mode (${name}) review never asks, ticks nor reads the token: the person ticks the box`, async () => {
    const { io, touched } = await run({ config })
    assert.deepEqual(requestPosts(io), [])
    assert.deepEqual(patches(io), [])
    assert.deepEqual(touched, [])
    assert.deepEqual(checks(io), [])
  })

test('E2: with no box on the PR it still asks: the comment needs no box', async () => {
  const { io } = await run({ box: false })
  assert.equal(requestPosts(io).length, 1)
})

for (const [name, setup] of [
  ['a ticked box', { isTicked: true }],
  ['a trusted request comment', { others: [request(PERSON, AT(3))] }],
  ["the machine account's request comment", { others: [request(LOGIN, AT(3))] }],
  ["the App's request comment", { others: [request(`${APP}[bot]`, AT(3))] }],
  [
    'a CodeRabbit review with a body',
    {
      reviews: [
        { id: 3, user: CODERABBIT, submitted_at: AT(4), body: 'Actionable comments posted: 0' },
      ],
    },
  ],
])
  test(`E2: with ${name} nothing is asked and the token is not read`, async () => {
    const { io, touched } = await run(setup)
    assert.deepEqual(requestPosts(io), [])
    assert.deepEqual(patches(io), [])
    assert.deepEqual(touched, [])
    assert.deepEqual(checks(io), [])
  })

test('E2: --reply never asks', async () => {
  const args = { numbers: [7], reply: '101', notApplicable: 'out of scope' }
  const { io } = await run({ args })
  assert.deepEqual(requestPosts(io), [])
  assert.ok(!io.calls.some((c) => c.includes('graphql')))
})

test('E2: --reviewer-clean never asks', async () => {
  const args = { numbers: [7], reviewerClean: true, reviewedSha: HEAD }
  const { io } = await run({ args })
  assert.deepEqual(requestPosts(io), [])
  assert.ok(!io.calls.some((c) => c.includes('graphql')))
})

test('review reads and checks the machine account token only when it must ask: never on --reply, --reviewer-clean, with a request there or outside the mode', async () => {
  const asks = await run()
  assert.ok(asks.touched.some((path) => path.includes('agent-pr-token')))
  assert.equal(checks(asks.io).length, 1)
  for (const setup of [
    { args: { numbers: [7], reply: '101', notApplicable: 'out of scope' } },
    { args: { numbers: [7], reviewerClean: true, reviewedSha: HEAD } },
    { others: [request(PERSON, AT(3))] },
    { config: CONFIG },
  ]) {
    const quiet = await run(setup)
    assert.deepEqual(quiet.touched, [])
    assert.deepEqual(checks(quiet.io), [])
  }
})

test('E2: a token of another account than github.machineAccount is refused: nothing is posted and the person ticks', async () => {
  const other = { ...ON, github: { ...ON.github, machineAccount: 'someone-else' } }
  const { io, report } = await run({ config: other })
  assert.deepEqual(requestPosts(io), [])
  assert.match(report, /belongs to workampo-agent, not to the machine account someone-else/)
  assert.match(report, /person ticks CodeRabbit's Trigger review box on PR #7, once/)
})

test('E2: no token file: nothing is asked and the person ticks the box, once', async () => {
  const io = fakeIo(boxResponses({}))
  io.exists = () => false
  io.readFile = () => ''
  await review(io, { args: { numbers: [7] }, config: ON })
  assert.deepEqual(requestPosts(io), [])
  assert.match(io.output.join('\n'), /No machine account token/)
  assert.match(io.output.join('\n'), /person ticks CodeRabbit's Trigger review box on PR #7, once/)
})

test('E2: a PR opened by someone else is never commented by the machine account', async () => {
  const { io, report } = await run({ author: 'stranger' })
  assert.deepEqual(requestPosts(io), [])
  assert.match(report, /opened by stranger, not by the machine account/)
  assert.match(report, /person ticks CodeRabbit's Trigger review box on PR #7, once/)
})

test('E2: a refused comment: the person ticks the box, the reason names the permission, the token never shown', async () => {
  const { io, report } = await run({ post: new Error(`HTTP 403 ${MACHINE}`) })
  assert.equal(requestPosts(io).length, 1)
  assert.match(report, /Pull requests: Read and write/)
  assert.match(report, /person ticks CodeRabbit's Trigger review box on PR #7, once/)
  assert.ok(!report.includes(MACHINE))
})

test('E2: a trusted edit in the history is a request: nothing is asked and CodeRabbit is waited for', async () => {
  const { io, report, touched } = await run({ edits: [edit(PERSON, AT(10))] })
  assert.deepEqual(requestPosts(io), [])
  assert.deepEqual(touched, [])
  assert.match(report, /CodeRabbit still reviewing PR #7/)
})

test("E2: a person's tick in the edit history is a request even with older notices on the PR", async () => {
  const { io } = await run({ edits: [edit(PERSON, AT(10))], isTicked: true })
  assert.deepEqual(requestPosts(io), [])
})

test('E2: the edit history unreadable: nothing is asked, and it says so', async () => {
  const { io, report } = await run({ history: new Error('HTTP 502') })
  assert.deepEqual(requestPosts(io), [])
  assert.deepEqual(patches(io), [])
  assert.match(report, /history/i)
})

// CodeRabbit answered the request with its limit notice: asked once more only after it ran out.
const LIMIT = '> ## Review limit reached\n>\n> Next included review available in 41 minutes.'
const limit = (minutesAgo) => ({
  id: 30,
  user: CODERABBIT,
  created_at: AT(minutesAgo),
  updated_at: AT(minutesAgo),
  body: LIMIT,
})

test('E2: a request, then a limit notice still in force: no new request', async () => {
  const { io, touched } = await run({ others: [request(LOGIN, AT(60)), limit(10)] })
  assert.deepEqual(requestPosts(io), [])
  assert.deepEqual(touched, [])
})

test('E2: a request, then a limit notice that has run out: one new request', async () => {
  const { io, report } = await run({ others: [request(LOGIN, AT(100)), limit(60)] })
  assert.equal(requestPosts(io).length, 1)
  assert.match(report, /Asked CodeRabbit's review on PR #7 as the machine account/)
})

test('E2: a limit notice older than the request is no reason to ask again', async () => {
  const { io } = await run({ others: [limit(100), request(LOGIN, AT(60))] })
  assert.deepEqual(requestPosts(io), [])
})

// A trusted edit counts for the wait and for the backup reviewer exactly as a comment at that time.
const PROPOSES = /Stop: the person asks Sourcery, the backup reviewer/

test('E2: a trusted edit 10 minutes ago, no answer from CodeRabbit: still pending, no proposal', async () => {
  const { report } = await run({ config: CONFIG, edits: [edit(APP, AT(10))] })
  assert.match(report, /CodeRabbit still reviewing PR #7/)
  assert.doesNotMatch(report, PROPOSES)
})

test('E2: a trusted edit 31 minutes ago, no answer: CodeRabbit is overdue for the backup reviewer', async () => {
  const { report } = await run({ config: CONFIG, edits: [edit(PERSON, AT(31))] })
  assert.match(report, /CodeRabbit has not answered the review asked at 2026-12-14 11:29 UTC/)
  assert.match(report, /not a clean round/)
  assert.match(report, PROPOSES)
})

test('E2: a newer trusted edit than an old comment is the request: not overdue', async () => {
  const { report } = await run({
    config: CONFIG,
    others: [request(PERSON, AT(40))],
    edits: [edit(APP, AT(5))],
  })
  assert.match(report, /CodeRabbit still reviewing PR #7/)
  assert.doesNotMatch(report, PROPOSES)
})

test('E2: a newer trusted comment than an old edit is the request: not overdue', async () => {
  const { report } = await run({
    config: CONFIG,
    others: [request(PERSON, AT(5))],
    edits: [edit(APP, AT(40))],
  })
  assert.match(report, /CodeRabbit still reviewing PR #7/)
  assert.doesNotMatch(report, PROPOSES)
})

test('E2: edits of CodeRabbit itself or of a stranger are no request', async () => {
  const { report } = await run({
    config: CONFIG,
    edits: [edit('coderabbitai', AT(10)), edit('stranger', AT(12))],
  })
  assert.doesNotMatch(report, /CodeRabbit still reviewing PR #7/)
})

test('E2: the newest trusted edit is the request, whoever edited after it', async () => {
  const { report } = await run({
    config: CONFIG,
    edits: [edit('coderabbitai', AT(2)), edit(APP, AT(3)), edit(PERSON, AT(31))],
  })
  assert.match(report, /CodeRabbit still reviewing PR #7/)
  assert.doesNotMatch(report, PROPOSES)
})

// The old 5-minute fallback (a second request when CodeRabbit did not react to a tick) is gone: the
// App posts nothing, whatever time passed since a tick.
test('E2: a tick 6 minutes ago and no reaction: nothing is posted, no fallback comment', async () => {
  const { io, report } = await run({
    isTicked: true,
    edits: [edit(APP, AT(6))],
    checks: [{ name: 'CodeRabbit', status: 'completed' }],
  })
  assert.deepEqual(requestPosts(io), [])
  assert.deepEqual(patches(io), [])
  assert.ok(!io.calls.some((c) => c.includes('pr') && c.includes('comment')))
  assert.doesNotMatch(report, /did not react/i)
})
