import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { runAsMachine } from './machine-account.mjs'
import { pr } from './pr.mjs'
import {
  boxComment,
  boxResponses,
  patches,
  prFakeIo,
  prResponses,
  REPO,
  YAML,
} from './pr.test-support.mjs'

// Ticket 500, E1, E3, E4, E5: with `work.noCustomers` on, `pnpm work pr` opens the PR with the
// machine account's token (the file `.workampo/agent-pr-token`), so CodeRabbit sees a person.

const MACHINE = 'github_pat_machine_secret'
const LOGIN = 'workampo-bot'
const URL_50 = 'https://github.com/worKampo/workampo/pull/50'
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
const HEADER = 'github-authentication-token-expiration'

// What `gh api --include user` prints: the status line, the headers, a blank line, the body.
const userResponse = ({ status = 'HTTP/2.0 200 OK', expires, header = HEADER } = {}) =>
  [
    status,
    'Content-Type: application/json; charset=utf-8',
    ...(expires ? [`${header}: ${expires}`] : []),
    'X-Oauth-Scopes: ',
    '',
    JSON.stringify({ login: LOGIN }),
  ].join('\r\n')

function prIo({ token = `${MACHINE}\n`, user = userResponse(), overrides = {}, changed } = {}) {
  const files = token === null ? FILES : { ...FILES, '.workampo/agent-pr-token': token }
  return prFakeIo(
    {
      ...prResponses({ plan: PLAN, tasks: TASKS, changed }),
      [`gh api ${REPO}/issues/50/comments`]: '',
      'gh api --include user': user,
      ...overrides,
    },
    { env: { GH_TOKEN: TOKEN }, files },
  )
}

const rows = (io) => io.calls.map((call, i) => ({ call, text: call.join(' '), ...io.options[i] }))
const withMachineToken = (io) => rows(io).filter((r) => r.env?.GH_TOKEN === MACHINE)
const POST = `gh api --method POST ${REPO}/pulls --input -`
// The machine account's POST; the App's own `gh pr create`.
const created = (io) => rows(io).filter((r) => r.text === POST)
const byApp = (io) => rows(io).filter((r) => r.text.startsWith('gh pr create'))
const checked = (io) => rows(io).filter((r) => r.text.startsWith('gh api --include user'))
const everything = (io) =>
  [...io.output, ...io.warnings, ...Object.values(io.writes), ...io.inputs].join('\n')
const said = (io) => [...io.output, ...io.warnings].join('\n')

test('E1: with the mode on and a valid token, the machine account opens the PR through REST: the token only in the env of the check and of the POST', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  const [check] = checked(io)
  const [open] = created(io)
  assert.ok(check && open, io.calls.map((c) => c.join(' ')).join('\n'))
  assert.deepEqual(
    withMachineToken(io).map((r) => r.text),
    ['gh api --include user', POST],
  )
  assert.equal(check.env.GH_TOKEN, MACHINE, 'the content is trimmed')
  assert.deepEqual(byApp(io), [])
  const sent = JSON.parse(open.input)
  assert.deepEqual(Object.keys(sent).toSorted(), ['base', 'body', 'head', 'title'])
  assert.equal(sent.base, 'master')
  assert.equal(sent.head, BRANCH_15)
  assert.ok(sent.title.length > 0)
  const [body] = Object.entries(io.writes).filter(([path]) => /workampo-pr-15\.md$/.test(path))
  assert.ok(body, Object.keys(io.writes).join('\n'))
  assert.equal(sent.body, body[1])
  assert.ok(!open.input.includes(MACHINE))
  assert.doesNotMatch(io.output.join('\n'), /Open the PR with your account/)
})

test('E1: the App adds the labels through the API, after the PR exists and with no token in env', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  const all = rows(io)
  const labels = all.find((r) => r.text.endsWith(`${REPO}/issues/50/labels --input -`))
  assert.ok(labels, all.map((r) => r.text).join('\n'))
  assert.match(labels.text, /^gh api --method POST /)
  assert.equal(labels.env, undefined)
  const sent = JSON.parse(labels.input).labels
  assert.deepEqual(sent.toSorted(), ISSUE_15.labels.map((l) => l.name).toSorted())
  assert.ok(all.indexOf(created(io)[0]) < all.indexOf(labels))
})

test('E1: Plan and Progress comments and the card go as the App, after the labels', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  const all = rows(io)
  const comments = all.filter((r) => r.text.startsWith('gh pr comment'))
  assert.deepEqual(
    comments.map((r) => r.input.split('\n')[0]),
    ['# Plan', '# Progress'],
  )
  for (const c of comments) assert.equal(c.call[3], '50')
  assert.equal(withMachineToken(io).length, 2)
  const labelAt = all.findIndex((r) => r.text.includes('/issues/50/labels'))
  assert.ok(labelAt >= 0 && labelAt < all.indexOf(comments[0]))
  assert.ok(all.some((r) => r.text.startsWith('gh project')))
})

test('E1: it logs the login of the account and the URL, and the token is in no output, write, input nor argument', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  assert.ok(
    io.output.includes(`PR opened by the machine account ${LOGIN}: ${URL_50}`),
    io.output.join('\n'),
  )
  assert.ok(!everything(io).includes(MACHINE))
  for (const r of rows(io)) assert.ok(!r.text.includes(MACHINE), r.text)
})

test('E1: the machine account wins over the App when work.appOpensPrs is on too', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE_APP })
  assert.equal(created(io).length, 1)
  assert.equal(created(io)[0].env?.GH_TOKEN, MACHINE)
  assert.deepEqual(byApp(io), [])
})

test('E1: --dry-run with the token opens nothing and writes nothing', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, dryRun: true }, config: MODE })
  assert.deepEqual(created(io), [])
  assert.deepEqual(byApp(io), [])
  assert.ok(io.output.join('\n').includes(`${LOGIN} (gh api --method POST ${REPO}/pulls`))
  assert.ok(!everything(io).includes(MACHINE))
  assert.doesNotMatch(io.output.join('\n'), /Open the PR with your account/)
})

test('E1: the machine account opens, the App ticks the CodeRabbit box (no token in env)', () => {
  const io = prIo({ overrides: boxResponses({ comments: [boxComment()] }) })
  pr(io, { args: WITH, config: MODE })
  assert.equal(withMachineToken(io).length, 2)
  const [tick] = patches(io)
  assert.ok(tick, io.calls.map((c) => c.join(' ')).join('\n'))
  assert.equal(tick.env, undefined)
})

test('E1: a rerun on a PR already open reads no token and checks nothing', () => {
  const io = prIo({
    overrides: {
      'gh pr list': [{ url: URL_50, number: 50, isCrossRepository: false }],
      [`gh api ${REPO}/issues/50/comments`]: '',
    },
  })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(checked(io), [])
  assert.deepEqual(withMachineToken(io), [])
  assert.deepEqual(created(io), [])
})

// E3: no usable token (the file, the account, the expiry): the person's command, with the reason.
const REASONS = [
  ['an absent file', { token: null }],
  ['an empty file', { token: '  \n' }],
]

for (const [name, setup] of REASONS)
  test(`E3: ${name}: the person's command, the reason line first, nothing opened and no check`, () => {
    const io = prIo(setup)
    pr(io, { args: WITH, config: MODE })
    const out = io.output.join('\n')
    assert.match(out, /no machine account token/i)
    assert.match(out, /\.workampo[\\/]agent-pr-token/)
    assert.match(out, /docs\/process\/bootstrap\.md/)
    assert.ok(out.indexOf('gh pr create') >= 0, out)
    assert.ok(out.search(/no machine account token/i) < out.indexOf('gh pr create'), out)
    assert.deepEqual(created(io), [])
    assert.deepEqual(byApp(io), [])
    assert.deepEqual(checked(io), [])
  })

test('E3: a rejected gh api (revoked or expired token): the person command and the rejected line', () => {
  const io = prIo({ user: new Error('HTTP 401: Bad credentials') })
  pr(io, { args: WITH, config: MODE })
  const out = io.output.join('\n')
  assert.match(out, /rejected/i)
  assert.match(out, /renew/i)
  assert.ok(out.indexOf('gh pr create') >= 0, out)
  assert.ok(out.search(/rejected/i) < out.indexOf('gh pr create'), out)
  assert.deepEqual(created(io), [])
  assert.ok(!everything(io).includes(MACHINE))
})

test('E3: a status that is not 2xx counts as rejected too', () => {
  const io = prIo({ user: userResponse({ status: 'HTTP/2.0 403 Forbidden' }) })
  pr(io, { args: WITH, config: MODE })
  assert.match(io.output.join('\n'), /rejected/i)
  assert.deepEqual(created(io), [])
})

test('E3: a token that expired: the person command and the expired line with its date', () => {
  const io = prIo({ user: userResponse({ expires: '2026-11-18 10:00:00 UTC' }) })
  pr(io, { args: WITH, config: MODE })
  const out = io.output.join('\n')
  assert.match(out, /expired/i)
  assert.ok(out.includes('2026-11-18'), out)
  assert.ok(out.indexOf('gh pr create') >= 0, out)
  assert.ok(out.search(/expired/i) < out.indexOf('gh pr create'), out)
  assert.deepEqual(created(io), [])
})

test('E3: a token that expires exactly now counts as expired', () => {
  const io = prIo({ user: userResponse({ expires: '2026-11-18 10:42:00 UTC' }) })
  pr(io, { args: WITH, config: MODE })
  assert.match(io.output.join('\n'), /expired/i)
  assert.deepEqual(created(io), [])
})

test('E1: the order is the POST, labels, the tick, then Plan and Progress', () => {
  const io = prIo({ overrides: boxResponses({ comments: [boxComment()] }) })
  pr(io, { args: WITH, config: MODE })
  const texts = rows(io).map((r) => r.text)
  const at = (find) => texts.findIndex(find)
  const labels = at((t) => t.includes('/issues/50/labels'))
  const tick = at((t) => t.includes('--method PATCH'))
  const plan = at((t) => t.startsWith('gh pr comment'))
  assert.ok(labels >= 0 && labels < tick && tick < plan, texts.join('\n'))
})

test('E3: with work.appOpensPrs on and no token, the App opens the PR as today', () => {
  const io = prIo({ token: null })
  pr(io, { args: WITH, config: MODE_APP })
  assert.deepEqual(created(io), [])
  assert.equal(byApp(io).length, 1)
  assert.equal(byApp(io)[0].env, undefined)
  assert.match(byApp(io)[0].text, /--label/)
  assert.deepEqual(checked(io), [])
})

// E4: the token expires within 7 days: it opens, and the warning says when and to renew.
const SOON = [
  ['in 6 days', '2026-11-24 10:00:00 UTC', '2026-11-24'],
  ['with a +0000 offset', '2026-11-24 10:00:00 +0000', '2026-11-24'],
  ['in exactly 7 days', '2026-11-25 10:42:00 UTC', '2026-11-25'],
]

for (const [name, expires, date] of SOON)
  test(`E4: a token that expires ${name}: opens and warns with the date and "renew"`, () => {
    const io = prIo({ user: userResponse({ expires }) })
    pr(io, { args: WITH, config: MODE })
    assert.equal(created(io).length, 1)
    assert.equal(created(io)[0].env.GH_TOKEN, MACHINE)
    assert.ok(said(io).includes(date), said(io))
    assert.match(said(io), /renew/i)
    assert.match(said(io), /docs\/process\/bootstrap\.md/)
  })

test('E4: the header name is read whatever its case', () => {
  const io = prIo({
    user: userResponse({
      expires: '2026-11-24 10:00:00 UTC',
      header: 'GitHub-Authentication-Token-Expiration',
    }),
  })
  pr(io, { args: WITH, config: MODE })
  assert.equal(created(io).length, 1)
  assert.match(said(io), /renew/i)
})

for (const [name, expires] of [
  ['in 8 days', '2026-11-27 10:00:00 UTC'],
  ['no header', undefined],
])
  test(`E4: ${name}: opens with no warning`, () => {
    const io = prIo({ user: userResponse({ expires }) })
    pr(io, { args: WITH, config: MODE })
    assert.equal(created(io)[0].env.GH_TOKEN, MACHINE)
    assert.doesNotMatch(said(io), /renew|expire/i)
  })

// E5: mode off or --by-person: the token is not read, the person opens, and ticks the box.
const NOT_READ = [
  ['the mode off', CONFIG, WITH],
  ['--by-person', MODE, { ...WITH, byPerson: true }],
]

for (const [name, config, args] of NOT_READ)
  test(`E5: with ${name} and the token file present, the token is not read and the person ticks the box`, () => {
    const io = prIo()
    const read = io.readFile
    const readPaths = []
    io.readFile = (path) => {
      readPaths.push(path)
      return read(path)
    }
    pr(io, { args, config })
    assert.deepEqual(checked(io), [])
    assert.deepEqual(withMachineToken(io), [])
    assert.ok(!readPaths.some((path) => path.includes('agent-pr-token')))
    assert.doesNotMatch(io.output.join('\n'), /machine account/i)
    const out = io.output.join('\n')
    assert.match(out, /gh pr create --repo worKampo\/workampo/)
    assert.match(out, /tick .*Trigger review/i)
    assert.doesNotMatch(out, /@coderabbitai review/)
  })

test('E5: with no reviewable file the person message does not ask to tick the box', () => {
  const io = prIo({ changed: ['pnpm-lock.yaml'] })
  pr(io, { args: WITH, config: CONFIG })
  assert.doesNotMatch(io.output.join('\n'), /Trigger review|@coderabbitai review/)
  assert.match(io.output.join('\n'), /no reviewable file/)
})

test('E5: the person command keeps the labels it has today', () => {
  const io = prIo()
  pr(io, { args: WITH, config: CONFIG })
  const out = io.output.join('\n')
  for (const label of ISSUE_15.labels) assert.ok(out.includes(`--label '${label.name}'`), out)
})

test('the machine account runs only the REST POST that opens a PR: any other gh call is refused before it runs', () => {
  const calls = []
  const io = { run: (command, args) => calls.push([command, ...args]) }
  const account = { login: LOGIN, env: { GH_TOKEN: MACHINE } }
  const pulls = ['api', '--method', 'POST', 'repos/worKampo/workampo/pulls', '--input', '-']
  for (const args of [
    ['pr', 'create', '--title', 't'],
    ['api', 'user'],
    ['pr', 'comment', '50'],
    ['pr', 'merge', '50'],
    ['api', '--method', 'PUT', 'repos/worKampo/workampo/pulls', '--input', '-'],
    ['api', '--method', 'POST', 'repos/worKampo/workampo/pulls/50/merge', '--input', '-'],
    ['api', '--method', 'POST', 'repos/worKampo/workampo/issues', '--input', '-'],
    ['api', '--method', 'POST', 'repos/worKampo/workampo/pulls', '-f', 'title=t'],
    [...pulls, '--jq', '.html_url'],
  ])
    assert.throws(() => runAsMachine(io, { account, args }), /only opens PRs/)
  assert.deepEqual(calls, [])
  runAsMachine(io, { account, args: pulls, input: '{}' })
  assert.deepEqual(calls, [['gh', ...pulls]])
})

test('E3: GitHub refuses the POST after the token passed its check: the person gets the command with the reason, the token never shown', () => {
  const refused = new Error(
    `gh api failed: HTTP 403: Resource not accessible by personal access token ${MACHINE}`,
  )
  const io = prIo({ overrides: { [`gh api --method POST ${REPO}/pulls`]: refused } })
  pr(io, { args: WITH, config: MODE })
  const out = said(io)
  assert.equal(created(io).length, 1)
  assert.match(out, /machine account could not open the PR \(.*Resource not accessible/)
  assert.match(out, /Open the PR with your account/)
  assert.match(out, /bootstrap\.md/)
  assert.ok(out.indexOf('could not open') < out.indexOf('Open the PR with your account'), out)
  assert.doesNotMatch(everything(io), new RegExp(MACHINE))
  assert.doesNotMatch(out, /PR opened/)
})

test('E3: an answer with no html_url counts as a refusal: the person gets the command', () => {
  const io = prIo({ overrides: { [`gh api --method POST ${REPO}/pulls`]: '{"message":"x"}' } })
  pr(io, { args: WITH, config: MODE })
  const out = said(io)
  assert.match(out, /machine account could not open the PR \(GitHub gave no PR URL/)
  assert.match(out, /Open the PR with your account/)
  assert.doesNotMatch(out, /PR opened/)
})
