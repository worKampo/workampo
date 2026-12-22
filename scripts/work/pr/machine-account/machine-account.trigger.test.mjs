import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'
import { pr } from '../pr.mjs'
import {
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
} from '../pr.test-support.mjs'

// Ticket 500, E2 in `pr`: CodeRabbit ignores a bot's request, so in the mode the machine account, a
// user, asks CodeRabbit's review by commenting `@coderabbitai review` on the PR, once, right after
// opening it and on a rerun. The App ticks nothing and comments nothing.

const MACHINE = 'github_pat_machine_secret'
const LOGIN = 'workampo-agent'
const MODE = {
  ...CONFIG,
  github: { ...CONFIG.github, machineAccount: LOGIN },
  work: { ...CONFIG.work, noCustomers: true },
}
const MODE_APP = { ...MODE, work: { ...MODE.work, appOpensPrs: true } }
const TOKEN_FILE = '.workampo/agent-pr-token'
const FILES = {
  'modules/_core/docs/companies.md': 'Rule: invite @issue(#15)',
  'summary.md': 'Adds invitations.',
  '.coderabbit.yaml': YAML,
  [TOKEN_FILE]: `${MACHINE}\n`,
}
const PLAN = 'PRD #12 · Ticket #15\n\nDesign.'
const TASKS = '# Tasks\n\n| ID | Task |\n| --- | --- |\n| T1 | Do it |\n\nWaves: 1'
const WITH = { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' }
const OPEN_61 = [
  { url: 'https://github.com/worKampo/workampo/pull/61', number: 61, isCrossRepository: false },
]
const AT = '2026-11-18T10:41:30Z'
const REVIEW = '@coderabbitai review'
const asUser = (login, body) => ({
  id: 7,
  user: { login, type: login.endsWith('[bot]') ? 'Bot' : 'User' },
  created_at: AT,
  updated_at: AT,
  body,
})
// The same comment, posted at `time`.
const postedAt = (comment, time) => ({ ...comment, created_at: time, updated_at: time })
const USER = `HTTP/2.0 200 OK\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ login: LOGIN })}`

// A new PR (50, the machine account opens it) or a rerun on PR 61, with `comments` on it.
function prIo({ rerun = false, changed, author = LOGIN, token = true, post, ...box } = {}) {
  const number = rerun ? 61 : 50
  const comments = box.comments ?? [boxComment()]
  const files = token ? FILES : { ...FILES, [TOKEN_FILE]: '' }
  return prFakeIo(
    {
      ...prResponses({ plan: PLAN, tasks: TASKS, changed }),
      ...(rerun && { 'gh pr list': OPEN_61 }),
      ...boxResponses({ pr: number, ...box, comments }),
      'gh api --include user': USER,
      [`gh api ${REPO}/pulls/${number} --jq .user.login`]: `${author}\n`,
      [`gh api --method POST ${REPO}/issues/${number}/comments`]: post ?? '{}',
    },
    { env: { GH_TOKEN: TOKEN }, files },
  )
}

const text = (io) => io.calls.map((c) => c.join(' ')).join('\n')
const said = (io) => [...io.output, ...io.warnings].join('\n')
const everything = (io) => [said(io), text(io), ...io.inputs].join('\n')

test('E2: after the machine account opens the PR it comments @coderabbitai review as itself, once, nothing ticked', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  const calls = io.calls.map((c) => c.join(' '))
  const created = calls.findIndex((c) => c.startsWith('gh pr create'))
  const posted = calls.findIndex((c) => c.includes(`body=${REVIEW}`))
  assert.ok(created >= 0 && created < posted, text(io))
  const [request] = requestPosts(io)
  assert.equal(request.text, `gh api --method POST ${REPO}/issues/50/comments -f body=${REVIEW}`)
  assert.equal(request.env.GH_TOKEN, MACHINE)
  assert.equal(requestPosts(io).length, 1)
  assert.deepEqual(patches(io), [])
  assert.ok(!everything(io).includes(MACHINE))
})

test('E2: a PR just opened has its reviews not read: there is none yet', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  assert.ok(!io.calls.some((c) => c.join(' ').includes('/pulls/50/reviews')), text(io))
})

test('E2: it reads the edit history of the box comment through GraphQL by its node id', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  const graphql = io.calls.find((c) => c[1] === 'api' && c[2] === 'graphql')
  assert.ok(graphql, text(io))
  assert.ok(graphql.includes('id=IC_box900'), graphql.join(' '))
})

test('E2: the App opening the PR (the machine account without a token) asks nothing: the person ticks the box once', () => {
  const io = prIo({ token: false })
  pr(io, { args: WITH, config: MODE_APP })
  assert.deepEqual(requestPosts(io), [])
  assert.deepEqual(patches(io), [])
  assert.match(said(io), /The person ticks CodeRabbit's Trigger review box on PR #50, once/)
})

test('E2: a rerun on the open PR with no request asks it once, as the machine account', () => {
  const io = prIo({ rerun: true })
  pr(io, { args: WITH, config: MODE })
  assert.equal(requestPosts(io).length, 1, text(io))
  assert.equal(requestPosts(io)[0].env.GH_TOKEN, MACHINE)
  assert.ok(requestPosts(io)[0].text.includes('/issues/61/comments'))
  assert.deepEqual(patches(io), [])
})

test('E1: a rerun on the open PR adds its labels again as the App: a POST only adds', () => {
  const io = prIo({ rerun: true })
  pr(io, { args: WITH, config: MODE })
  const labels = io.calls
    .map((call, i) => ({ text: call.join(' '), ...io.options[i] }))
    .filter((r) => r.text.includes('/issues/61/labels'))
  assert.equal(labels.length, 1, text(io))
  assert.ok(labels[0].text.startsWith('gh api --method POST'))
  assert.notEqual(labels[0].env?.GH_TOKEN, MACHINE)
  assert.match(labels[0].input, /type:/)
})

test('E2: with no box on the PR yet it still asks: the comment needs no box', () => {
  const io = prIo({ comments: [] })
  pr(io, { args: WITH, config: MODE })
  assert.equal(requestPosts(io).length, 1)
})

test('E2: a box in a comment of someone else is not the CodeRabbit box: its edits are not read', () => {
  const forged = boxComment({ user: { login: 'stranger', type: 'User' }, id: 901 })
  const io = prIo({ comments: [forged] })
  pr(io, { args: WITH, config: MODE })
  assert.ok(!io.calls.some((c) => c[2] === 'graphql'))
})

// A request was already made: nothing is asked again.
const MADE = [
  ["the person's comment", { comments: [boxComment(), asUser('workampo-dev', REVIEW)] }],
  ["the machine account's comment", { comments: [boxComment(), asUser(LOGIN, REVIEW)] }],
  ["the App's comment", { comments: [boxComment(), asUser('workampo-agents[bot]', REVIEW)] }],
  ["the person's tick of the box", { comments: [boxComment({ isTicked: true })] }],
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
]

for (const [name, setup] of MADE)
  test(`E2: ${name} is a request already made: nothing is asked`, () => {
    const io = prIo({ rerun: true, ...setup })
    pr(io, { args: WITH, config: MODE })
    assert.deepEqual(requestPosts(io), [])
    assert.deepEqual(patches(io), [])
    assert.ok(
      io.calls.some((c) => c.includes(`${REPO}/issues/61/comments`)),
      'the comments of the PR were read',
    )
  })

test('E2: a request on the PR already: no token read, nothing checked', () => {
  const comments = [boxComment(), asUser('workampo-dev', REVIEW)]
  const io = prIo({ rerun: true, comments })
  pr(io, { args: WITH, config: MODE })
  assert.ok(!io.calls.some((c) => c.includes('--include')))
})

for (const [name, edits] of [
  ["CodeRabbit's own edit", [edit('coderabbitai', AT)]],
  ["a stranger's edit", [edit('stranger', AT)]],
])
  test(`E2: ${name} is no request: it is asked`, () => {
    const io = prIo({ rerun: true, edits })
    pr(io, { args: WITH, config: MODE })
    assert.equal(requestPosts(io).length, 1, text(io))
  })

// CodeRabbit answered the request with its limit notice: asked once more only after it ran out.
const NOTICE = '> ## Review limit reached\n>\n> Next included review available in 41 minutes.'
const limit = (at) => ({
  ...postedAt(asUser('coderabbitai[bot]', NOTICE), at),
  id: 8,
  user: CODERABBIT_USER,
})

test('E2: the request, then a limit notice still in force: not asked again', () => {
  const comments = [
    boxComment(),
    postedAt(asUser(LOGIN, REVIEW), '2026-11-18T10:00:00Z'),
    limit('2026-11-18T10:20:00Z'),
  ]
  const io = prIo({ rerun: true, comments })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(requestPosts(io), [])
})

test('E2: the request, then a limit notice that ran out: pr does not ask again, pnpm work review does', () => {
  const comments = [
    boxComment(),
    postedAt(asUser(LOGIN, REVIEW), '2026-11-18T09:00:00Z'),
    limit('2026-11-18T09:30:00Z'),
  ]
  const io = prIo({ rerun: true, comments })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(requestPosts(io), [])
})

test('E2: with two CodeRabbit comments holding a box, both histories are read', () => {
  const older = boxComment()
  const newer = { ...boxComment({ id: 901 }), created_at: '2026-11-18T10:41:50Z' }
  const io = prIo({ rerun: true, comments: [older, newer] })
  pr(io, { args: WITH, config: MODE })
  const graphql = io.calls.filter((c) => c[2] === 'graphql').map((c) => c.join(' '))
  assert.ok(graphql.some((c) => c.includes('id=IC_box900')))
  assert.ok(graphql.some((c) => c.includes('id=IC_box901')))
})

test('E2: the edit history unreadable: nothing is asked, and it says so', () => {
  const io = prIo({ rerun: true, edits: new Error('HTTP 502') })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(requestPosts(io), [])
  assert.match(said(io), /history/i)
})

test('E2: a PR opened by someone else is never commented by the machine account', () => {
  const io = prIo({ rerun: true, author: 'stranger' })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(requestPosts(io), [])
  assert.match(said(io), /opened by stranger/)
  assert.match(said(io), /ticks CodeRabbit's Trigger review box on PR #61, once/)
})

test('E2: a refused comment: the person ticks the box and the rest of the PR goes on', () => {
  const io = prIo({ post: new Error('HTTP 403: Resource not accessible by personal access token') })
  pr(io, { args: WITH, config: MODE })
  assert.match(said(io), /Pull requests: Read and write/)
  assert.match(said(io), /ticks CodeRabbit's Trigger review box on PR #50, once/)
  const sent = io.calls.map((_, i) => io.options[i].input ?? '')
  assert.ok(sent.some((input) => input.startsWith('# Plan')))
  assert.ok(sent.some((input) => input.startsWith('# Progress')))
})

test('E2: with no reviewable file nothing is asked', () => {
  const io = prIo({ changed: ['pnpm-lock.yaml'] })
  pr(io, { args: WITH, config: MODE })
  assert.match(said(io), /no reviewable file/)
  assert.deepEqual(requestPosts(io), [])
})

for (const [name, args, config] of [
  ['--by-person', { ...WITH, byPerson: true }, MODE],
  ['the mode off', WITH, CONFIG],
])
  test(`E2: a rerun with ${name} asks nothing: the person ticks the box`, () => {
    const io = prIo({ rerun: true })
    pr(io, { args, config })
    assert.deepEqual(requestPosts(io), [])
    assert.deepEqual(patches(io), [])
    assert.ok(!io.calls.some((c) => c.includes('--include')))
  })
