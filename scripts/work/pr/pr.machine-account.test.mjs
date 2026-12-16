import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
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
// Each wrapped test says in which task it flips; the unwrapped ones guard what already holds.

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
const created = (io) => rows(io).filter((r) => r.text.startsWith('gh pr create'))
const checked = (io) => rows(io).filter((r) => r.text.startsWith('gh api --include user'))
const everything = (io) =>
  [...io.output, ...io.warnings, ...Object.values(io.writes), ...io.inputs].join('\n')
const said = (io) => [...io.output, ...io.warnings].join('\n')

test('E1: with the mode on and a valid token, the machine account opens the PR: the token only in the env of the check and of gh pr create', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    const [check] = checked(io)
    const [open] = created(io)
    assert.ok(check && open, io.calls.map((c) => c.join(' ')).join('\n'))
    assert.deepEqual(
      withMachineToken(io).map((r) => r.text.split(' ').slice(0, 3).join(' ')),
      ['gh api --include', 'gh pr create'],
    )
    assert.equal(check.env.GH_TOKEN, MACHINE, 'the content is trimmed')
    assert.match(open.text, /--repo worKampo\/workampo --base master/)
    assert.ok(open.text.includes(`--head ${BRANCH_15}`), open.text)
    assert.match(open.text, /--title .* --body-file /)
    assert.doesNotMatch(open.text, /--label/)
    assert.doesNotMatch(io.output.join('\n'), /Open the PR with your account/)
  })
})

test('E1: the App adds the labels through the API, after the PR exists and with no token in env', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    const all = rows(io)
    const labels = all.find((r) => r.text.endsWith(`${REPO}/issues/50/labels --input -`))
    assert.ok(labels, all.map((r) => r.text).join('\n'))
    assert.match(labels.text, /^gh api --method POST /)
    assert.equal(labels.env, undefined)
    const sent = JSON.parse(labels.input).labels
    assert.deepEqual(sent.toSorted(), ISSUE_15.labels.map((l) => l.name).toSorted())
    assert.ok(all.indexOf(created(io)[0]) < all.indexOf(labels))
  })
})

test('E1: Plan and Progress comments and the card go as the App, after the labels', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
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
})

test('E1: it logs the login of the account and the URL, and the token is in no output, write, input nor argument', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.ok(
      io.output.includes(`PR opened by the machine account ${LOGIN}: ${URL_50}`),
      io.output.join('\n'),
    )
    assert.ok(!everything(io).includes(MACHINE))
    for (const r of rows(io)) assert.ok(!r.text.includes(MACHINE), r.text)
  })
})

test('E1: the machine account wins over the App when work.appOpensPrs is on too', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE_APP })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(created(io).length, 1)
    assert.equal(created(io)[0].env?.GH_TOKEN, MACHINE)
    assert.doesNotMatch(created(io)[0].text, /--label/)
  })
})

test('E1: --dry-run with the token opens nothing and writes nothing', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, dryRun: true }, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(created(io), [])
    assert.ok(!everything(io).includes(MACHINE))
    assert.doesNotMatch(io.output.join('\n'), /Open the PR with your account/)
  })
})

test('E1: the machine account opens, the App ticks the CodeRabbit box (no token in env)', () => {
  const io = prIo({ overrides: boxResponses({ comments: [boxComment()] }) })
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(withMachineToken(io).length, 2)
    const [tick] = patches(io)
    assert.ok(tick, io.calls.map((c) => c.join(' ')).join('\n'))
    assert.equal(tick.env, undefined)
  })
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
    // T1 of #500: flips in T2 (replace assert.throws with its body)
    assert.throws(() => {
      const out = io.output.join('\n')
      assert.match(out, /no machine account token/i)
      assert.match(out, /\.workampo[\\/]agent-pr-token/)
      assert.match(out, /docs\/process\/bootstrap\.md/)
      assert.ok(out.indexOf('gh pr create') >= 0, out)
      assert.ok(out.search(/no machine account token/i) < out.indexOf('gh pr create'), out)
      assert.deepEqual(created(io), [])
      assert.deepEqual(checked(io), [])
    })
  })

test('E3: a rejected gh api (revoked or expired token): the person command and the rejected line', () => {
  const io = prIo({ user: new Error('HTTP 401: Bad credentials') })
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    const out = io.output.join('\n')
    assert.match(out, /rejected/i)
    assert.match(out, /renew/i)
    assert.ok(out.indexOf('gh pr create') >= 0, out)
    assert.ok(out.search(/rejected/i) < out.indexOf('gh pr create'), out)
    assert.deepEqual(created(io), [])
    assert.ok(!everything(io).includes(MACHINE))
  })
})

test('E3: a status that is not 2xx counts as rejected too', () => {
  const io = prIo({ user: userResponse({ status: 'HTTP/2.0 403 Forbidden' }) })
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(io.output.join('\n'), /rejected/i)
    assert.deepEqual(created(io), [])
  })
})

test('E3: a token that expired: the person command and the expired line with its date', () => {
  const io = prIo({ user: userResponse({ expires: '2026-11-18 10:00:00 UTC' }) })
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    const out = io.output.join('\n')
    assert.match(out, /expired/i)
    assert.ok(out.includes('2026-11-18'), out)
    assert.ok(out.indexOf('gh pr create') >= 0, out)
    assert.ok(out.search(/expired/i) < out.indexOf('gh pr create'), out)
    assert.deepEqual(created(io), [])
  })
})

test('E3: a token that expires exactly now counts as expired', () => {
  const io = prIo({ user: userResponse({ expires: '2026-11-18 10:42:00 UTC' }) })
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.match(io.output.join('\n'), /expired/i)
    assert.deepEqual(created(io), [])
  })
})

test('E1: the order is create, labels, the tick, then Plan and Progress', () => {
  const io = prIo({ overrides: boxResponses({ comments: [boxComment()] }) })
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T3 (replace assert.throws with its body)
  assert.throws(() => {
    const texts = rows(io).map((r) => r.text)
    const at = (find) => texts.findIndex(find)
    const labels = at((t) => t.includes('/issues/50/labels'))
    const tick = at((t) => t.includes('--method PATCH'))
    const plan = at((t) => t.startsWith('gh pr comment'))
    assert.ok(labels >= 0 && labels < tick && tick < plan, texts.join('\n'))
  })
})

test('E3: with work.appOpensPrs on and no token, the App opens the PR as today', () => {
  const io = prIo({ token: null })
  pr(io, { args: WITH, config: MODE_APP })
  assert.equal(created(io).length, 1)
  assert.equal(created(io)[0].env, undefined)
  assert.match(created(io)[0].text, /--label/)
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
    // T1 of #500: flips in T2 (replace assert.throws with its body)
    assert.throws(() => {
      assert.equal(created(io).length, 1)
      assert.equal(created(io)[0].env.GH_TOKEN, MACHINE)
      assert.ok(said(io).includes(date), said(io))
      assert.match(said(io), /renew/i)
      assert.match(said(io), /docs\/process\/bootstrap\.md/)
    })
  })

test('E4: the header name is read whatever its case', () => {
  const io = prIo({
    user: userResponse({
      expires: '2026-11-24 10:00:00 UTC',
      header: 'GitHub-Authentication-Token-Expiration',
    }),
  })
  pr(io, { args: WITH, config: MODE })
  // T1 of #500: flips in T2 (replace assert.throws with its body)
  assert.throws(() => {
    assert.equal(created(io).length, 1)
    assert.match(said(io), /renew/i)
  })
})

for (const [name, expires] of [
  ['in 8 days', '2026-11-27 10:00:00 UTC'],
  ['no header', undefined],
])
  test(`E4: ${name}: opens with no warning`, () => {
    const io = prIo({ user: userResponse({ expires }) })
    pr(io, { args: WITH, config: MODE })
    // T1 of #500: flips in T2 (replace assert.throws with its body)
    assert.throws(() => {
      assert.equal(created(io)[0].env.GH_TOKEN, MACHINE)
      assert.doesNotMatch(said(io), /renew|expire/i)
    })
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
    // T1 of #500: flips in T2 (replace assert.throws with its body)
    assert.throws(() => {
      const out = io.output.join('\n')
      assert.match(out, /gh pr create --repo worKampo\/workampo/)
      assert.match(out, /tick .*Trigger review/i)
      assert.doesNotMatch(out, /@coderabbitai review/)
    })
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
