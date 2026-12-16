import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from './review.mjs'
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
} from './review.test-support.mjs'

// Ticket 500, E2 in `review` (the fake clock reads 2026-12-14 12:00 UTC): in the no-customers mode every
// poll ticks CodeRabbit's "Trigger review" box as the App when no request was made; a trusted edit of
// the box comment is a request for the wait and the backup reviewer; no reaction in 5 minutes falls
// back to one `@coderabbitai review` comment. Outside the mode the person ticks and nothing is posted.
// T1 of #500: the wrapped tests flip in T3; the unwrapped ones pass today and guard the same rules.

// Ticket 500: CodeRabbit's "Trigger review" box in its summary comment, and the world around it:
// the box ticks when the App PATCHes the comment (and the history then shows the App's edit).
const BOX = 900
const BOX_ID = 'e9bb8d72-00e8-4f67-9cb2-caf3b22574fe'
const boxBody = (isTicked = false) =>
  [
    'Walkthrough of the changes.',
    '',
    '<!-- This is an auto-generated comment: skip review by coderabbit.ai -->',
    '',
    '> [!IMPORTANT]',
    `> - [${isTicked ? 'x' : ' '}] <!-- {"checkboxId":"${BOX_ID}"} --> Trigger review`,
    '> ',
    '> This repository does not receive automatic reviews because it has fewer than 10 stars.',
    '>',
    '> - [ ] <!-- {"checkboxId":"other"} --> Another option',
    '',
    '<!-- end of auto-generated comment: skip review by coderabbit.ai -->',
  ].join('\n')
const boxComment = ({ isTicked = false, at = '2026-12-14T11:00:00Z', user = CODERABBIT } = {}) => ({
  id: BOX,
  node_id: `IC_box${BOX}`,
  user,
  created_at: at,
  updated_at: at,
  body: boxBody(isTicked),
})
// GraphQL gives a bot's login without "[bot]".
const edit = (login, at) => ({
  editedAt: at,
  editor: { login, __typename: login === 'workampo-dev' ? 'User' : 'Bot' },
})

// Responses of a PR with the box: `others` are the other issue comments (after the box), `edits` the
// box comment's history, newest first; a `history` Error makes it unreadable, a `patch` Error makes
// the App's tick refused.
function boxResponses({
  others = [],
  edits = [],
  isTicked = false,
  box = true,
  history,
  patch = '{}',
  ...rest
} = {}) {
  const world = { isTicked, edits: [...edits] }
  const comment = () => boxComment({ isTicked: world.isTicked })
  return {
    ...prResponses({ checks: [{ name: 'CodeRabbit', status: 'completed' }], ...rest }),
    [`gh api ${REPO}/pulls/7/reviews`]: lines(rest.reviews ?? []),
    [`gh api ${REPO}/issues/7/comments`]: () => lines([...(box ? [comment()] : []), ...others]),
    // Re-read: the whole comment, or its body when a --jq asks for it.
    [`gh api ${REPO}/issues/comments/${BOX}`]: (args) =>
      args.includes('--jq') ? comment().body : JSON.stringify(comment()),
    [`gh api --method PATCH ${REPO}/issues/comments/${BOX}`]: () => {
      if (patch instanceof Error) return patch
      world.isTicked = true
      world.edits.unshift(edit('workampo-agents', NOW))
      return patch
    },
    'gh api graphql': () =>
      history ?? JSON.stringify({ data: { node: { userContentEdits: { nodes: world.edits } } } }),
    'gh pr comment': '',
    'gh api --method POST': '{}',
  }
}

const pairs = (io) => io.calls.map((call) => ({ call, text: call.join(' '), ...call.options }))
const patches = (io) => pairs(io).filter((p) => p.text.includes('--method PATCH'))
// The App's "@coderabbitai review": a PR comment or an API post, the text as an argument or on stdin.
const requestPosts = (io) =>
  pairs(io).filter(
    (p) =>
      !p.text.includes('PATCH') &&
      (p.call[1] === 'pr' || p.text.includes('--method POST')) &&
      (p.input?.trim() === '@coderabbitai review' ||
        p.call.some(
          (arg) => arg === '@coderabbitai review' || arg === 'body=@coderabbitai review',
        ) ||
        /"body":\s*"@coderabbitai review"/.test(p.input ?? '')),
  )

const ON = { ...CONFIG, work: { noCustomers: true } }
const AT = (minutesAgo) =>
  new Date(Date.parse('2026-12-14T12:00:00Z') - minutesAgo * 60_000)
    .toISOString()
    .replace('.000Z', 'Z')
const APP = 'workampo-agents'
const PERSON = 'workampo-dev'
const CHECKS = [{ name: 'CodeRabbit', status: 'completed' }]

async function run({ config = ON, args = { numbers: [7] }, ...setup } = {}) {
  const io = fakeIo(boxResponses(setup))
  let error
  try {
    await review(io, { args, config })
  } catch (caught) {
    error = caught
  }
  return { io, error, report: io.output.join('\n') }
}

test('E2: in the mode, review ticks the box as the App when no request was made', async () => {
  const { io, error } = await run()
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(error, undefined)
    assert.equal(patches(io).length, 1)
    assert.equal(patches(io)[0].text, `gh api --method PATCH ${REPO}/issues/comments/900 --input -`)
    assert.equal(patches(io)[0].env, undefined)
    assert.deepEqual(JSON.parse(patches(io)[0].input), { body: boxBody(true) })
    assert.deepEqual(requestPosts(io), [])
  })
})

test('E2: with --wait every poll looks, but the box is ticked once', async () => {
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
  await review(io, { args: { numbers: [7], wait: true }, config: ON })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(io.sleeps.length, 1)
    assert.equal(patches(io).length, 1)
  })
})

test('E2: --dry-run ticks nothing, posts nothing and says it would tick', async () => {
  const { io, report } = await run({ args: { numbers: [7], dryRun: true } })
  assert.deepEqual(patches(io), [])
  assert.deepEqual(requestPosts(io), [])
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, /would tick/i)
  })
})

test('E2: outside the mode review never ticks nor comments: the person ticks the box', async () => {
  const { io } = await run({ config: CONFIG })
  assert.deepEqual(patches(io), [])
  assert.deepEqual(requestPosts(io), [])
})

for (const [name, setup] of [
  ['no box on the PR', { box: false }],
  ['a ticked box', { isTicked: true }],
  ['a trusted request comment', { others: [request(PERSON, AT(3))] }],
])
  test(`E2: with ${name} nothing is ticked`, async () => {
    const { io } = await run(setup)
    assert.deepEqual(patches(io), [])
    assert.deepEqual(requestPosts(io), [])
  })

test('E2: --reply never ticks', async () => {
  const args = { numbers: [7], reply: '101', notApplicable: 'out of scope' }
  const { io } = await run({ args })
  assert.deepEqual(patches(io), [])
  assert.ok(!io.calls.some((c) => c.includes('graphql')))
})

test('E2: --reviewer-clean never ticks', async () => {
  const args = { numbers: [7], reviewerClean: true, reviewedSha: HEAD }
  const { io } = await run({ args })
  assert.deepEqual(patches(io), [])
  assert.ok(!io.calls.some((c) => c.includes('graphql')))
})

test('review never reads the machine account token file nor checks it', async () => {
  const io = fakeIo(boxResponses({}))
  const touched = []
  io.exists = (path) => touched.push(path)
  io.readFile = (path) => touched.push(path)
  await review(io, { args: { numbers: [7] }, config: ON })
  assert.deepEqual(touched, [])
  assert.ok(!io.calls.some((c) => c.includes('--include')))
})

test('E2: a trusted edit in the history is a request: nothing is ticked and CodeRabbit is waited for', async () => {
  const { io, report } = await run({ edits: [edit(PERSON, AT(10))] })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(patches(io), [])
    assert.match(report, /CodeRabbit still reviewing PR #7/)
  })
})

test('E2: the edit history unreadable: nothing is ticked, nothing is asked, and it says so', async () => {
  const { io, report } = await run({ history: new Error('HTTP 502') })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(patches(io), [])
    assert.deepEqual(requestPosts(io), [])
    assert.match(report, /history/i)
  })
})

test('E2: a refused tick: the App comments @coderabbitai review once and says it could not tick', async () => {
  const { io, report } = await run({ patch: new Error('HTTP 403') })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(requestPosts(io).length, 1)
    assert.match(report, /could not tick/i)
    assert.match(report, /@coderabbitai review/)
    assert.match(report, /issue/)
  })
})

// A trusted edit counts for the wait and for the backup reviewer exactly as a comment at that time.
const PROPOSES = /Stop: the person asks Sourcery, the backup reviewer/

test('E2: a trusted edit 10 minutes ago, no answer from CodeRabbit: still pending, no proposal', async () => {
  const { report } = await run({ config: CONFIG, edits: [edit(APP, AT(10))] })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, /CodeRabbit still reviewing PR #7/)
    assert.doesNotMatch(report, PROPOSES)
  })
})

test('E2: a trusted edit 31 minutes ago, no answer: CodeRabbit is overdue for the backup reviewer', async () => {
  const { report } = await run({ config: CONFIG, edits: [edit(PERSON, AT(31))] })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, /CodeRabbit has not answered the review asked at 2026-12-14 11:29 UTC/)
    assert.match(report, /not a clean round/)
    assert.match(report, PROPOSES)
  })
})

test('E2: a newer trusted edit than an old comment is the request: not overdue', async () => {
  const { report } = await run({
    config: CONFIG,
    others: [request(PERSON, AT(40))],
    edits: [edit(APP, AT(5))],
  })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, /CodeRabbit still reviewing PR #7/)
    assert.doesNotMatch(report, PROPOSES)
  })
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
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(report, /CodeRabbit still reviewing PR #7/)
    assert.doesNotMatch(report, PROPOSES)
  })
})

// No reaction: a tick 5 minutes ago or more with nothing from CodeRabbit since, in the mode.
const TICK = (minutesAgo) => ({ isTicked: true, edits: [edit(APP, AT(minutesAgo))] })
const answered = { id: 20, user: CODERABBIT, created_at: AT(4), body: 'Revisaré los cambios.' }

test('E2: a tick exactly 5 minutes ago and nothing from CodeRabbit: the fallback fires', async () => {
  const { io, report } = await run({ ...TICK(5), checks: CHECKS })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(requestPosts(io).length, 1)
    assert.match(report, /did not react/i)
  })
})

test('E2: a tick 6 minutes ago and nothing from CodeRabbit: one @coderabbitai review and it says so', async () => {
  const { io, report } = await run({ ...TICK(6), checks: CHECKS })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(requestPosts(io).length, 1)
    assert.equal(requestPosts(io)[0].env, undefined)
    assert.match(report, /did not react/i)
    assert.match(report, /issue/)
  })
})

for (const [name, setup, config = ON] of [
  ['a tick 3 minutes ago', TICK(3)],
  [
    'a CodeRabbit check run started after the tick',
    { ...TICK(6), checks: [{ name: 'CodeRabbit', status: 'in_progress', started_at: AT(4) }] },
  ],
  ['a CodeRabbit comment after the tick', { ...TICK(6), others: [answered] }],
  [
    'a CodeRabbit edit after the tick',
    { ...TICK(6), edits: [edit('coderabbitai', AT(4)), edit(APP, AT(6))] },
  ],
  [
    'a CodeRabbit review with a body after the tick',
    {
      ...TICK(6),
      reviews: [
        { id: 3, user: CODERABBIT, submitted_at: AT(4), body: 'Actionable comments posted: 0' },
      ],
    },
  ],
  [
    'a trusted request comment after the tick (the fallback already made)',
    { ...TICK(6), others: [request(APP, AT(2))] },
  ],
  ['the mode off', TICK(6), CONFIG],
])
  test(`E2: no fallback comment with ${name}`, async () => {
    const { io, report } = await run({ checks: CHECKS, config, ...setup })
    assert.deepEqual(requestPosts(io), [])
    assert.doesNotMatch(report, /did not react/i)
  })
