import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  askReview,
  boxComments,
  findBox,
  needsRequest,
  parseEdits,
  triggerState,
} from './trigger.mjs'

// The pure parts of asking CodeRabbit's review: finding its "Trigger review" box, the edit history,
// whether a request was already made, when it is asked again (a limit notice that ran out), and the
// machine account's one request.

const CODERABBIT = { login: 'coderabbitai[bot]', type: 'Bot' }
const TRUSTED = ['workampo-dev', 'workampo-agents[bot]']
const line = (mark = ' ', id = 'e9bb8d72') =>
  `- [${mark}] <!-- {"checkboxId":"${id}"} --> Trigger review`
const body = (box) =>
  ['Walkthrough.', '', '> [!IMPORTANT]', `> ${box}`, '>', `> ${line(' ', 'other')} more`].join('\n')
const comment = (text, user = CODERABBIT) => ({ id: 1, user, created_at: AT(60), body: text })
const AT = (minutesAgo) =>
  new Date(Date.parse('2026-12-14T12:00:00Z') - minutesAgo * 60_000).toISOString()
const NOW = Date.parse('2026-12-14T12:00:00Z')

test('findBox finds the box line, quoted or not, with free spaces in the HTML comment', () => {
  assert.deepEqual(findBox(body(line())), { at: 3, isTicked: false })
  assert.deepEqual(findBox(line()), { at: 0, isTicked: false })
  assert.deepEqual(findBox(`a\r\n${line('x')}\r\n`), { at: 1, isTicked: true })
  assert.deepEqual(findBox(line('X')), { at: 0, isTicked: true })
  const spaced = '>   - [ ] <!--   { "checkboxId" : "any id" }   --> Trigger review'
  assert.deepEqual(findBox(spaced), { at: 0, isTicked: false })
})

test('findBox ignores other boxes, an empty id and a line with more text', () => {
  assert.equal(findBox('- [ ] <!-- {"checkboxId":"a"} --> Another option'), null)
  assert.equal(findBox('- [ ] <!-- {"checkboxId":""} --> Trigger review'), null)
  assert.equal(findBox(`${line()} now`), null)
  assert.equal(findBox(`text ${line()}`), null)
  assert.equal(findBox(undefined), null)
})

test("boxComments keeps only CodeRabbit's comments holding a box, ticked or not", () => {
  const ticked = comment(body(line('x')))
  const forged = comment(body(line()), { login: 'stranger', type: 'User' })
  const fake = comment(body(line()), { login: 'coderabbitai[bot]', type: 'User' })
  assert.deepEqual(boxComments([comment('summary'), ticked, forged, fake]), [ticked])
})

test('parseEdits reads the editors with any [bot] suffix removed', () => {
  const output = JSON.stringify({
    data: {
      node: {
        userContentEdits: {
          nodes: [
            { editedAt: AT(1), editor: { login: 'workampo-agents[bot]' } },
            { editedAt: AT(2), editor: { login: 'coderabbitai' } },
            { editedAt: AT(3), editor: null },
          ],
        },
      },
    },
  })
  assert.deepEqual(parseEdits(output), [
    { at: AT(1), login: 'workampo-agents' },
    { at: AT(2), login: 'coderabbitai' },
    { at: AT(3), login: '' },
  ])
  assert.deepEqual(parseEdits('{"data":{"node":null}}'), [])
})

const box = comment(body(line()))
const state = (setup) =>
  triggerState({ comments: [box], reviews: [], edits: [], trusted: TRUSTED, ...setup })

test('triggerState: no request with an unticked box and no trusted edit, comment or review', () => {
  const s = state({
    edits: [
      { at: AT(1), login: 'coderabbitai' },
      { at: AT(2), login: 'stranger' },
    ],
  })
  assert.equal(s.isMade, false)
  assert.equal(s.edited, null)
  assert.deepEqual(s.boxes, [box])
})

for (const [name, setup] of [
  [
    "the person's comment",
    { comments: [box, comment('@coderabbitai review', { login: 'workampo-dev' })] },
  ],
  [
    "the App's comment",
    { comments: [box, comment('@coderabbitai review please', { login: 'workampo-agents[bot]' })] },
  ],
  ['a ticked box', { comments: [comment(body(line('x')))] }],
  [
    'a CodeRabbit review with a body',
    { reviews: [{ user: CODERABBIT, body: 'Actionable comments posted: 0' }] },
  ],
  ["the App's edit (GraphQL login)", { edits: [{ at: AT(1), login: 'workampo-agents' }] }],
  [
    "the person's edit under a newer CodeRabbit one",
    {
      edits: [
        { at: AT(1), login: 'coderabbitai' },
        { at: AT(9), login: 'workampo-dev' },
      ],
    },
  ],
])
  test(`triggerState: ${name} is a request already made`, () => {
    assert.equal(state(setup).isMade, true)
  })

for (const [name, setup] of [
  [
    "a stranger's comment",
    { comments: [box, comment('@coderabbitai review', { login: 'stranger' })] },
  ],
  ['an empty CodeRabbit review', { reviews: [{ user: CODERABBIT, body: '  ' }] }],
  ["someone else's review", { reviews: [{ user: { login: 'x', type: 'User' }, body: 'ok' }] }],
])
  test(`triggerState: ${name} is no request`, () => {
    assert.equal(state(setup).isMade, false)
  })

test('triggerState: the newest trusted edit is the one, whatever the order given', () => {
  const edits = [
    { at: AT(9), login: 'workampo-dev' },
    { at: AT(3), login: 'workampo-agents' },
    { at: AT(1), login: 'coderabbitai' },
  ]
  assert.deepEqual(state({ edits }).edited, { at: AT(3), login: 'workampo-agents' })
})

// needsRequest: when the review is to be asked now.
const LIMIT = '> ## Review limit reached\n>\n> Next included review available in 41 minutes.'
const notice = (minutesAgo, text = LIMIT) => ({
  ...comment(text),
  id: 5,
  created_at: AT(minutesAgo),
  updated_at: AT(minutesAgo),
})
const asking = (minutesAgo, login = 'workampo-agent') => ({
  ...comment('@coderabbitai review', { login }),
  id: 4,
  created_at: AT(minutesAgo),
})
const MACHINE_TRUSTED = [...TRUSTED, 'workampo-agent']
const needs = (setup) =>
  needsRequest({
    comments: [box],
    reviews: [],
    edits: [],
    trusted: MACHINE_TRUSTED,
    now: NOW,
    ...setup,
  })

test('needsRequest: no request made, no review: it is asked', () => {
  assert.equal(needs({}), true)
})

test('needsRequest: a CodeRabbit review with a body: never, whatever else', () => {
  const reviews = [{ user: CODERABBIT, body: 'Actionable comments posted: 0' }]
  assert.equal(needs({ reviews }), false)
  assert.equal(needs({ reviews, comments: [box, notice(100)] }), false)
  assert.equal(needs({ reviews: [{ user: CODERABBIT, body: ' ' }] }), true)
})

for (const [name, setup] of [
  ['the machine account request', { comments: [box, asking(30)] }],
  ["the person's request", { comments: [box, asking(30, 'workampo-dev')] }],
  ["a person's tick in the edit history", { edits: [{ at: AT(30), login: 'workampo-dev' }] }],
  ['a ticked box', { comments: [comment(body(line('x')))] }],
])
  test(`needsRequest: ${name} is a request made: not asked again`, () => {
    assert.equal(needs(setup), false)
  })

test("needsRequest: a stranger's request is no request", () => {
  assert.equal(needs({ comments: [box, asking(30, 'stranger')] }), true)
})

test('needsRequest: a request, then a limit notice still in force: not asked again', () => {
  // The notice came 10 minutes ago for 41: it runs out in 31 minutes.
  assert.equal(needs({ comments: [box, asking(12), notice(10)] }), false)
})

test('needsRequest: a request, then a limit notice that has run out: asked once more', () => {
  assert.equal(needs({ comments: [box, asking(60), notice(42)] }), true)
  // Exactly when it runs out.
  assert.equal(needs({ comments: [box, asking(60), notice(41)] }), true)
  assert.equal(needs({ comments: [box, asking(60), notice(40)] }), false)
})

test('needsRequest: a limit notice older than the request, or after a later request: not asked', () => {
  assert.equal(needs({ comments: [box, notice(100), asking(60)] }), false)
  assert.equal(needs({ comments: [box, asking(100), notice(80), asking(10)] }), false)
})

test('needsRequest: a trusted edit of the box counts as the request that the notice must follow', () => {
  const edits = [{ at: AT(60), login: 'workampo-dev' }]
  assert.equal(needs({ edits, comments: [box, notice(42)] }), true)
  assert.equal(needs({ edits, comments: [box, notice(80)] }), false)
})

test('needsRequest: a notice that is not a limit, or has no wait, never asks again', () => {
  const manual = notice(100, '> ## Manual review required')
  const noWait = notice(100, '> ## Review limit reached\n>\n> You have used all reviews.')
  assert.equal(needs({ comments: [box, asking(200), manual] }), false)
  assert.equal(needs({ comments: [box, asking(200), noWait] }), false)
})

// PR #511: the person's tick at 15:42 met the limit; the push at 17:45 put a fresh, unticked box.
const fresh = (minutesAgo) => ({ ...box, updated_at: AT(minutesAgo) })
const IDLE = { pending: [], finishedAt: null }
const tick = [{ at: AT(120), login: 'workampo-dev' }]

test('needsRequest: an unticked box put after the request, the check idle: asked once more', () => {
  assert.equal(needs({ edits: tick, comments: [fresh(10)], check: IDLE }), true)
  assert.equal(needs({ comments: [asking(120), fresh(10)], check: IDLE }), true)
})

for (const [name, setup] of [
  [
    'CodeRabbit reviewing (its check not completed)',
    { check: { ...IDLE, pending: ['CodeRabbit'] } },
  ],
  ['its check finished as a review', { check: { ...IDLE, finishedAt: AT(5) } }],
  ['no check known (pnpm work pr)', {}],
  ['the box put before the request', { check: IDLE, comments: [fresh(130)] }],
  [
    'the box ticked',
    { check: IDLE, comments: [{ ...comment(body(line('x'))), updated_at: AT(10) }] },
  ],
])
  test(`needsRequest: a box after the request, but ${name}: not asked`, () => {
    assert.equal(needs({ edits: tick, comments: [fresh(10)], ...setup }), false)
  })

// askReview: the machine account's one comment.
const ACCOUNT = { login: 'workampo-agent', env: { GH_TOKEN: 'secret_machine_token' } }
function askIo({ author = 'workampo-agent', post, read } = {}) {
  const calls = []
  const output = []
  return {
    calls,
    output,
    now: () => new Date(NOW),
    log: (text) => output.push(text),
    // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
    run: (command, args, options) => {
      calls.push({ args: [command, ...args], env: options?.env })
      if (read instanceof Error && args.includes('--jq')) throw read
      if (args.includes('--jq')) return `${author}\n`
      if (post instanceof Error && args.includes('POST')) throw post
      return '{}'
    },
  }
}
const asked = (io) => io.calls.filter((c) => c.args.includes('POST'))
const options = (setup) => ({
  repository: 'worKampo/workampo',
  number: 7,
  config: { github: { machineAccount: 'workampo-agent' } },
  comments: [box],
  reviews: [],
  edits: [],
  trusted: MACHINE_TRUSTED,
  account: ACCOUNT,
  ...setup,
})

test('askReview: comments the request as the machine account, once across polls', () => {
  const io = askIo()
  const memo = {}
  assert.equal(askReview(io, options({ memo })), 'asked')
  assert.equal(askReview(io, options({ memo })), null)
  assert.equal(asked(io).length, 1)
  assert.deepEqual(asked(io)[0].args, [
    'gh',
    'api',
    '--method',
    'POST',
    'repos/worKampo/workampo/issues/7/comments',
    '-f',
    'body=@coderabbitai review',
  ])
  assert.equal(asked(io)[0].env.GH_TOKEN, 'secret_machine_token')
  assert.match(
    io.output.join('\n'),
    /Asked CodeRabbit's review on PR #7 as the machine account workampo-agent/,
  )
})

test('askReview: the token is in the env of the comment only, never in args nor output', () => {
  const io = askIo()
  askReview(io, options({}))
  assert.deepEqual(
    io.calls.filter((c) => c.env).map((c) => c.args[3]),
    ['POST'],
  )
  assert.ok(!JSON.stringify([...io.calls.map((c) => c.args), io.output]).includes('secret_machine'))
})

test('askReview: a request already made asks nothing and says nothing', () => {
  const io = askIo()
  assert.equal(askReview(io, options({ comments: [box, asking(5)] })), null)
  assert.deepEqual(io.calls, [])
  assert.deepEqual(io.output, [])
})

test('askReview: --dry-run says it would comment and posts nothing', () => {
  const io = askIo()
  assert.equal(askReview(io, options({ args: { dryRun: true } })), null)
  assert.deepEqual(io.calls, [])
  assert.match(
    io.output.join('\n'),
    /Would comment @coderabbitai review on PR #7 as the machine account\./,
  )
})

test('askReview: a PR of someone else is not asked: the person ticks the box, once', () => {
  const io = askIo({ author: 'stranger' })
  assert.equal(askReview(io, options({})), null)
  assert.deepEqual(asked(io), [])
  assert.match(io.output.join('\n'), /opened by stranger/)
  assert.match(io.output.join('\n'), /person ticks CodeRabbit's Trigger review box on PR #7, once/)
})

test('askReview: a refused comment names «Pull requests: Read and write», token redacted, and the person ticks', () => {
  const io = askIo({ post: new Error('HTTP 403 secret_machine_token') })
  assert.equal(askReview(io, options({})), null)
  const out = io.output.join('\n')
  assert.match(out, /Pull requests: Read and write/)
  assert.match(out, /person ticks CodeRabbit's Trigger review box on PR #7, once/)
  assert.ok(!out.includes('secret_machine'))
})

test('askReview: the author unreadable: nothing posted, the reason said, and the person ticks', () => {
  const io = askIo({ read: new Error('HTTP 502') })
  assert.equal(askReview(io, options({})), null)
  assert.deepEqual(asked(io), [])
  const out = io.output.join('\n')
  assert.match(out, /author of PR #7 could not be read as the App \(HTTP 502\)/)
  assert.match(out, /person ticks CodeRabbit's Trigger review box on PR #7, once/)
  assert.match(
    out,
    /with no box, while CodeRabbit's limit is in force, the person comments @coderabbitai review/,
  )
})
