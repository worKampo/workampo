import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import {
  boxBody,
  boxComment,
  boxResponses,
  CODERABBIT_USER,
  edit,
  lines,
  patches,
  prFakeIo,
  prResponses,
  REPO,
  requestPosts,
  YAML,
} from './pr.test-support.mjs'

// Ticket 500, E2 in `pr`: it asks CodeRabbit's review by ticking its "Trigger review" box, as the App,
// once, after opening the PR (the machine account's or the App's) and on a rerun in the mode.
// T1 of #500: the wrapped tests flip in T3; the unwrapped ones pass today and guard the same rules.

const MODE = { ...CONFIG, work: { ...CONFIG.work, noCustomers: true } }
const MODE_APP = { ...MODE, work: { ...MODE.work, appOpensPrs: true } }
const FILES = {
  'modules/_core/docs/companies.md': 'Rule: invite @wip(#15)',
  'summary.md': 'Adds invitations.',
  '.coderabbit.yaml': YAML,
}
const PLAN = 'PRD #12 · Ticket #15\n\nDesign.'
const TASKS = '# Tasks\n\n| ID | Task |\n| --- | --- |\n| T1 | Do it |\n\nWaves: 1'
const WITH = { numbers: [], bodyFile: 'summary.md' }
const OPEN_61 = [
  { url: 'https://github.com/worKampo/workampo/pull/61', number: 61, isCrossRepository: false },
]
const AT = '2026-11-18T10:41:30Z'
const asUser = (login, body) => ({
  id: 7,
  user: { login, type: login.endsWith('[bot]') ? 'Bot' : 'User' },
  created_at: AT,
  body,
})

// A new PR (50, the App opens it) or a rerun on PR 61, with `comments` on it.
function prIo({ rerun = false, changed, ...box } = {}) {
  const number = rerun ? 61 : 50
  const comments = box.comments ?? [boxComment()]
  return prFakeIo(
    {
      ...prResponses({ plan: PLAN, tasks: TASKS, changed }),
      ...(rerun && { 'gh pr list': OPEN_61 }),
      ...boxResponses({ pr: number, ...box, comments }),
    },
    { env: { GH_TOKEN: TOKEN }, files: FILES },
  )
}

const text = (io) => io.calls.map((c) => c.join(' ')).join('\n')
const said = (io) => [...io.output, ...io.warnings].join('\n')

test('E2: after the App opens the PR, it re-reads the box comment and ticks only that line, as the App', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    const calls = io.calls.map((c) => c.join(' '))
    const created = calls.findIndex((c) => c.startsWith('gh pr create'))
    const reread = calls.findIndex((c) => c.startsWith(`gh api ${REPO}/issues/comments/900`))
    const patched = calls.findIndex((c) => c.startsWith('gh api --method PATCH'))
    assert.ok(created >= 0 && created < reread && reread < patched, text(io))
    const [tick] = patches(io)
    assert.equal(tick.text, `gh api --method PATCH ${REPO}/issues/comments/900 --input -`)
    assert.equal(tick.env, undefined)
    assert.deepEqual(JSON.parse(tick.input), { body: boxBody(true) })
    assert.equal(patches(io).length, 1)
    assert.deepEqual(requestPosts(io), [])
  })
})

test('E2: it reads the edit history of the comment through GraphQL by its node id', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    const graphql = io.calls.find((c) => c[1] === 'api' && c[2] === 'graphql')
    assert.ok(graphql, text(io))
    assert.ok(graphql.includes('id=IC_box900'), graphql.join(' '))
  })
})

for (const [name, config] of [
  ['with work.appOpensPrs on', MODE_APP],
  ['with only work.noCustomers on', MODE],
])
  test(`E2: a rerun on the open PR ${name} ticks the box once`, () => {
    const io = prIo({ rerun: true })
    pr(io, { args: WITH, config })
    // T1 of #500: flips in T3 (replace assert.throws with its body)
    assert.throws(() => {
      assert.equal(patches(io).length, 1, text(io))
      assert.deepEqual(JSON.parse(patches(io)[0].input), { body: boxBody(true) })
      assert.deepEqual(requestPosts(io), [])
    })
  })

test('E2: with no box on the PR yet it says so, names pnpm work review, and asks nothing else', () => {
  const io = prIo({ comments: [] })
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(said(io), /Trigger review box is not on the PR yet/)
    assert.match(said(io), /pnpm work review/)
    assert.deepEqual(patches(io), [])
    assert.deepEqual(requestPosts(io), [])
  })
})

test('E2: a box in a comment of someone else is not CodeRabbit box: nothing is ticked', () => {
  const forged = boxComment({ user: { login: 'stranger', type: 'User' }, id: 901 })
  const io = prIo({ comments: [forged] })
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(said(io), /Trigger review box is not on the PR yet/)
    assert.deepEqual(patches(io), [])
  })
})

// A request was already made: nothing is ticked, nothing is asked again.
const MADE = [
  [
    "the person's comment",
    { comments: [boxComment(), asUser('workampo-dev', '@coderabbitai review')] },
  ],
  ['the box already ticked', { comments: [boxComment({ isTicked: true })] }],
  [
    'a CodeRabbit review with a body',
    { reviews: lines([{ id: 1, user: CODERABBIT_USER, body: 'Actionable comments posted: 0' }]) },
  ],
  ["the person's edit of the box comment", { edits: [edit('workampo-dev', AT)] }],
  ["the App's edit of the box comment", { edits: [edit('workampo-agents', AT)] }],
  [
    'a trusted edit older than a CodeRabbit one',
    { edits: [edit('coderabbitai', AT), edit('workampo-dev', '2026-11-18T10:30:00Z')] },
  ],
  ['the box ticked on the re-read', { reread: boxComment({ isTicked: true }) }],
]

for (const [name, setup] of MADE)
  test(`E2: ${name} is a request already made: nothing is ticked, nothing is asked`, () => {
    const io = prIo({ rerun: true, ...setup })
    pr(io, { args: WITH, config: MODE_APP })
    // T1 of #500: flips in T3 (replace assert.throws with its body)
    assert.throws(() => {
      assert.deepEqual(patches(io), [])
      assert.deepEqual(requestPosts(io), [])
      assert.ok(
        io.calls.some((c) => c.includes(`${REPO}/issues/61/comments`)),
        'the comments of the PR were read',
      )
    })
  })

for (const [name, edits] of [
  ["CodeRabbit's own edit", [edit('coderabbitai', AT)]],
  ["a stranger's edit", [edit('stranger', AT)]],
])
  test(`E2: ${name} is no request: the box is ticked`, () => {
    const io = prIo({ rerun: true, edits })
    pr(io, { args: WITH, config: MODE_APP })
    // T1 of #500: flips in T3 (replace assert.throws with its body)
    assert.throws(() => {
      assert.equal(patches(io).length, 1, text(io))
    })
  })

test('E2: a request of the App on the PR is a request already made: nothing is asked again', () => {
  const comments = [boxComment(), asUser('workampo-agents[bot]', '@coderabbitai review')]
  const io = prIo({ rerun: true, comments })
  pr(io, { args: WITH, config: MODE_APP })
  assert.deepEqual(patches(io), [])
  assert.deepEqual(requestPosts(io), [])
})

test('E2: with two CodeRabbit comments holding a box, the newer one is ticked and both histories are read', () => {
  const older = boxComment()
  const newer = { ...boxComment({ id: 901 }), created_at: '2026-11-18T10:41:50Z' }
  const io = prIo({ rerun: true, comments: [older, newer] })
  const responses = {
    [`gh api ${REPO}/issues/comments/901`]: JSON.stringify(newer),
    [`gh api --method PATCH ${REPO}/issues/comments/901`]: '{}',
  }
  const wrapped = io.run
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  io.run = (command, args, options) => {
    const key = [command, ...args].join(' ')
    const hit = Object.keys(responses).find((k) => key.startsWith(k))
    if (!hit) return wrapped(command, args, options)
    io.calls.push([command, ...args])
    io.options.push(options ?? {})
    return responses[hit]
  }
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(
      patches(io).map((p) => p.text),
      [`gh api --method PATCH ${REPO}/issues/comments/901 --input -`],
    )
    const graphql = io.calls.filter((c) => c[2] === 'graphql').map((c) => c.join(' '))
    assert.ok(graphql.some((c) => c.includes('id=IC_box900')))
    assert.ok(graphql.some((c) => c.includes('id=IC_box901')))
  })
})

test('E2: the edit history unreadable: nothing is ticked, nothing is asked, and it says so', () => {
  const io = prIo({ rerun: true, edits: new Error('HTTP 502') })
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(patches(io), [])
    assert.deepEqual(requestPosts(io), [])
    assert.match(said(io), /history/i)
  })
})

test('E2: a refused tick: the App comments @coderabbitai review once and says it could not tick', () => {
  const io = prIo({ patch: new Error('HTTP 403: Resource not accessible by integration') })
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(patches(io).length, 1)
    assert.equal(requestPosts(io).length, 1, text(io))
    assert.equal(requestPosts(io)[0].env, undefined)
    assert.match(said(io), /could not tick/i)
    assert.match(said(io), /@coderabbitai review/)
    assert.match(said(io), /issue/)
    // The rest of the PR's work goes on: Plan and Progress.
    const sent = io.calls.map((_, i) => io.options[i].input ?? '')
    assert.ok(sent.some((input) => input.startsWith('# Plan')))
    assert.ok(sent.some((input) => input.startsWith('# Progress')))
  })
})

test('E2: with no reviewable file nothing is ticked and nothing is asked', () => {
  const io = prIo({ changed: ['pnpm-lock.yaml'] })
  pr(io, { args: WITH, config: MODE_APP })
  assert.match(said(io), /no reviewable file/)
  assert.deepEqual(patches(io), [])
  assert.deepEqual(requestPosts(io), [])
})

for (const [name, args, config] of [
  ['--by-person', { ...WITH, byPerson: true }, MODE_APP],
  ['the mode off', WITH, CONFIG],
])
  test(`E2: a rerun with ${name} ticks nothing and asks nothing: the person ticks the box`, () => {
    const io = prIo({ rerun: true })
    pr(io, { args, config })
    assert.deepEqual(patches(io), [])
    assert.deepEqual(requestPosts(io), [])
  })
