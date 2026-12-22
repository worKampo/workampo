import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BRANCH_15, ISSUE_15 } from '../../test-support/fixtures.mjs'
import { pr } from '../pr.mjs'
import { boxComment, boxResponses, patches, REPO } from '../pr.test-support.mjs'
import { REQUEST } from './machine-account.mjs'

// Ticket 500, E1, E2, E3, E4, E5: with `work.noCustomers` on, `pnpm work pr` opens the PR with the
// machine account's token (the file `.workampo/agent-pr-token`), so CodeRabbit sees a person, and
// the same account comments `@coderabbitai review` on it: CodeRabbit ignores a bot's request.

import {
  checked,
  created,
  everything,
  LOGIN,
  MACHINE,
  MODE,
  MODE_APP,
  posted,
  prIo,
  rows,
  said,
  URL_50,
  userResponse,
  WITH,
  withMachineToken,
} from './machine-account.test-support.mjs'

test('E1: with the mode on and a valid token, the machine account opens the PR: the token only in the env of the check, gh pr create and the request comment', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  const [check] = checked(io)
  const [open] = created(io)
  assert.ok(check && open, io.calls.map((c) => c.join(' ')).join('\n'))
  assert.deepEqual(
    withMachineToken(io).map((r) => r.text.split(' ').slice(0, 3).join(' ')),
    ['gh api --include', 'gh pr create', 'gh api --method'],
  )
  assert.equal(check.env.GH_TOKEN, MACHINE, 'the content is trimmed')
  assert.match(open.text, /--repo worKampo\/workampo --base master/)
  assert.ok(open.text.includes(`--head ${BRANCH_15}`), open.text)
  assert.match(open.text, /--title .* --body-file /)
  assert.doesNotMatch(open.text, /--label/)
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

test("pr removes the folder's PROGRESS.md once the PR's Progress comment is posted", () => {
  const io = prIo()
  const removed = []
  io.remove = (path) => removed.push(path.replace(/\\/g, '/'))
  pr(io, { args: WITH, config: MODE })
  assert.ok(
    removed.some((path) => path.endsWith('/.work/PROGRESS.md')),
    removed.join('\n'),
  )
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
  assert.equal(withMachineToken(io).length, 3)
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
  assert.doesNotMatch(created(io)[0].text, /--label/)
})

test('E1: --dry-run with the token opens nothing and writes nothing', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, dryRun: true }, config: MODE })
  assert.deepEqual(created(io), [])
  assert.ok(!everything(io).includes(MACHINE))
  assert.doesNotMatch(io.output.join('\n'), /Open the PR with your account/)
})

test('E2: the machine account opens, then comments @coderabbitai review on the PR as itself, nothing ticked', () => {
  const io = prIo({ overrides: boxResponses({ comments: [boxComment()] }) })
  pr(io, { args: WITH, config: MODE })
  assert.equal(withMachineToken(io).length, 3)
  const [request] = posted(io)
  assert.ok(request, io.calls.map((c) => c.join(' ')).join('\n'))
  assert.equal(request.text, `gh api --method POST ${REPO}/issues/50/comments -f body=${REQUEST}`)
  assert.equal(request.env.GH_TOKEN, MACHINE)
  assert.equal(posted(io).length, 1)
  assert.deepEqual(patches(io), [])
  assert.match(
    io.output.join('\n'),
    new RegExp(`Asked CodeRabbit's review on PR #50 as the machine account ${LOGIN}`),
  )
})

test('E2: its author is read as the App, with no token in env, before the account comments', () => {
  const io = prIo()
  pr(io, { args: WITH, config: MODE })
  const all = rows(io)
  const read = all.find((r) => r.text === `gh api ${REPO}/pulls/50 --jq .user.login`)
  assert.ok(read, all.map((r) => r.text).join('\n'))
  assert.equal(read.env, undefined)
  assert.ok(
    all.findIndex((r) => r.text === read.text) <
      all.findIndex((r) => r.text === posted(io)[0].text),
  )
})

test('E2: a PR opened by someone else is not asked: nothing posted, the person ticks the box', () => {
  const io = prIo({ overrides: { [`gh api ${REPO}/pulls/50 --jq .user.login`]: 'stranger\n' } })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(posted(io), [])
  assert.match(said(io), /opened by stranger, not by the machine account/)
  assert.match(said(io), /ticks CodeRabbit's Trigger review box on PR #50, once/)
})

test('E2: a refused comment: the person ticks the box, the reason names the permission, the token never shown, Plan and Progress go on', () => {
  const refused = new Error(`HTTP 403: Resource not accessible by personal access token ${MACHINE}`)
  const io = prIo({
    overrides: { 'gh api --method POST repos/worKampo/workampo/issues/50/comments': refused },
  })
  pr(io, { args: WITH, config: MODE })
  assert.match(said(io), /Pull requests: Read and write/)
  assert.match(said(io), /ticks CodeRabbit's Trigger review box on PR #50, once/)
  assert.doesNotMatch(everything(io), new RegExp(MACHINE))
  assert.equal(rows(io).filter((r) => r.text.startsWith('gh pr comment')).length, 2)
})

test('E2: a request already on the PR (a rerun): nothing is asked, no token read, no check', () => {
  const io = prIo({
    overrides: {
      'gh pr list': [{ url: URL_50, number: 50, isCrossRepository: false }],
      [`gh api ${REPO}/issues/50/comments`]: `${JSON.stringify({ id: 3, user: { login: LOGIN, type: 'User' }, created_at: '2026-11-18T10:41:00Z', body: REQUEST })}\n`,
    },
  })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(checked(io), [])
  assert.deepEqual(posted(io), [])
  assert.deepEqual(withMachineToken(io), [])
})

test('E2: a rerun on an open PR with no request asks it once, as the machine account', () => {
  const io = prIo({
    overrides: {
      'gh pr list': [{ url: URL_50, number: 50, isCrossRepository: false }],
      [`gh api ${REPO}/pulls/50/reviews`]: '',
    },
  })
  pr(io, { args: WITH, config: MODE })
  assert.deepEqual(created(io), [])
  assert.equal(checked(io).length, 1)
  assert.equal(posted(io).length, 1)
  assert.equal(posted(io)[0].env.GH_TOKEN, MACHINE)
})

test('E2: --dry-run says it would open and ask as the machine account and posts nothing', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, dryRun: true }, config: MODE })
  assert.match(said(io), /Would open the PR as the machine account/)
  assert.match(said(io), /ask CodeRabbit's review on it as that account/)
  assert.deepEqual(posted(io), [])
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

test('E1: the order is create, labels, the request as the machine account, then Plan and Progress', () => {
  const io = prIo({ overrides: boxResponses({ comments: [boxComment()] }) })
  pr(io, { args: WITH, config: MODE })
  const texts = rows(io).map((r) => r.text)
  const at = (find) => texts.findIndex(find)
  const labels = at((t) => t.includes('/issues/50/labels'))
  const tick = at((t) => t.includes('body=@coderabbitai review'))
  const plan = at((t) => t.startsWith('gh pr comment'))
  assert.ok(labels >= 0 && labels < tick && tick < plan, texts.join('\n'))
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

test('E3: GitHub refuses gh pr create after the token passed its check: the person gets the command with the reason, the token never shown', () => {
  const refused = new Error(
    `gh pr failed: GraphQL: Resource not accessible by personal access token (createPullRequest) ${MACHINE}`,
  )
  const io = prIo({ overrides: { 'gh pr create': refused } })
  pr(io, { args: WITH, config: MODE })
  const out = said(io)
  assert.equal(created(io).length, 1)
  assert.match(out, /machine account could not open the PR \(.*Resource not accessible/)
  assert.match(out, /Open the PR with your account/)
  assert.match(out, /bootstrap\.md/)
  assert.match(out, /Resource owner is the organization/)
  assert.ok(out.indexOf('could not open') < out.indexOf('Open the PR with your account'), out)
  assert.doesNotMatch(everything(io), new RegExp(MACHINE))
  assert.doesNotMatch(out, /PR opened/)
})

test('E3: a token of another account than github.machineAccount is refused: the person command, nothing opened, the token never shown', () => {
  const other = { ...MODE, github: { ...MODE.github, machineAccount: 'someone-else' } }
  const io = prIo()
  pr(io, { args: WITH, config: other })
  const out = said(io)
  assert.match(out, new RegExp(`belongs to ${LOGIN}, not to the machine account someone-else`))
  assert.match(out, /Open the PR with your account/)
  assert.deepEqual(created(io), [])
  assert.deepEqual(posted(io), [])
  assert.doesNotMatch(everything(io), new RegExp(MACHINE))
})
