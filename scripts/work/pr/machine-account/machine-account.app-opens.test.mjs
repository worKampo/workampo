import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN, writeCalls } from '../../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG, ISSUE_15 } from '../../test-support/fixtures.mjs'
import { pr } from '../pr.mjs'
import {
  boxComment,
  boxResponses,
  patches,
  prFakeIo,
  prResponses,
  REPO,
  requestPosts,
} from '../pr.test-support.mjs'

// Ticket 496, E1: with `work.noCustomers` and `work.appOpensPrs` on, `pnpm work pr` opens the PR as the App. Ticket 500,
// E2: CodeRabbit ignores a bot's request, so the App neither ticks the box nor comments: the person ticks it once
// (only the machine account asks, see pr.machine-account.test.mjs). `--by-person` is the person's flow (the fallback). `--part` marks a ticket
// that has more PRs to come with the label `pr:more`.

const NO_CUSTOMERS = {
  ...CONFIG,
  work: { ...CONFIG.work, noCustomers: true, appOpensPrs: true },
}
const NO_APP = { ...CONFIG, work: { ...CONFIG.work, noCustomers: true } }
const SPEC = 'Rule: invite @wip(#15)'
const FILES = { 'modules/_core/docs/companies.md': SPEC, 'summary.md': 'Adds invitations.' }
const PLAN = 'PRD #12 · Ticket #15\n\nDesign.'
const TASKS = '# Tasks\n\n| ID | Task |\n| --- | --- |\n| T1 | Do it |\n\nWaves: 1'
const REQUEST = '@coderabbitai review'

function prIo(overrides = {}) {
  return prFakeIo(
    {
      ...prResponses({ plan: PLAN, tasks: TASKS }),
      // Ticket 500: `pr` reads the new PR's comments right after opening it.
      [`gh api ${REPO}/issues/50/comments`]: '',
      ...overrides,
    },
    { env: { GH_TOKEN: TOKEN }, files: FILES },
  )
}

const WITH = { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' }
const created = (io) => writeCalls(io).filter((c) => c.startsWith('gh pr create'))
// The request may travel as an argument or on stdin (--body-file -).
const requestsReview = (io) =>
  io.inputs.some((text) => text.trim() === REQUEST) ||
  io.calls.some((c) => c[1] === 'pr' && c[2] === 'comment' && c.includes(REQUEST))

test('E1: with work.noCustomers and work.appOpensPrs on, the App opens the PR itself', () => {
  const io = prIo()
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  const [open] = created(io)
  assert.ok(open, writeCalls(io).join('\n'))
  assert.match(open, /--repo worKampo\/workampo/)
  assert.match(open, /--base master/)
  assert.ok(open.includes(`--head ${BRANCH_15}`), open)
  assert.match(open, /--body-file /)
  for (const label of ISSUE_15.labels) assert.ok(open.includes(label.name), open)
  // The person has nothing to open: no command for them.
  assert.doesNotMatch(io.output.join('\n'), /Open the PR with your account/)
})

test('E2: the App opens the PR and does not ask the review: no tick, no comment, the person ticks the box once', () => {
  const io = prIo(boxResponses({ comments: [boxComment()] }))
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  const calls = io.calls.map((c) => c.join(' '))
  assert.ok(
    calls.some((c) => c.startsWith('gh pr create')),
    calls.join('\n'),
  )
  assert.deepEqual(patches(io), [])
  assert.deepEqual(requestPosts(io), [])
  assert.ok(!requestsReview(io))
  const out = io.output.join('\n')
  assert.match(out, /The person ticks CodeRabbit's Trigger review box on PR #50, once/)
  assert.match(out, /CodeRabbit ignores a bot's request/)
})

test('E1: with work.noCustomers off, pr still prints the command for the person and opens nothing', () => {
  const io = prIo()
  pr(io, { args: WITH, config: CONFIG })
  assert.deepEqual(created(io), [])
  assert.ok(!requestsReview(io))
  assert.match(io.output.join('\n'), /gh pr create --repo worKampo\/workampo/)
})

test('E1: with work.noCustomers on but no work.appOpensPrs, the person opens the PR', () => {
  const io = prIo()
  pr(io, { args: WITH, config: NO_APP })
  assert.deepEqual(created(io), [])
  assert.ok(!requestsReview(io))
  assert.match(io.output.join('\n'), /gh pr create --repo worKampo\/workampo/)
})

test('E1: --by-person keeps the person opening the PR even with work.noCustomers on', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, byPerson: true }, config: NO_CUSTOMERS })
  assert.deepEqual(created(io), [])
  assert.match(io.output.join('\n'), /gh pr create --repo worKampo\/workampo/)
  assert.ok(!requestsReview(io))
})

test('E1: --part marks the ticket with the label pr:more', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, part: true }, config: NO_CUSTOMERS })
  const labelled = io.calls.filter((c) => c[1] === 'issue' && c.includes('pr:more'))
  assert.ok(
    labelled.some((c) => c.includes('--add-label') || c[2] === 'edit'),
    io.calls.map((c) => c.join(' ')).join('\n'),
  )
})

test('E1: pr without --part removes pr:more from a ticket that carried it', () => {
  const io = prIo({
    'gh issue view 15': { ...ISSUE_15, labels: [...ISSUE_15.labels, { name: 'pr:more' }] },
  })
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  const removed = io.calls.filter((c) => c[1] === 'issue' && c.includes('pr:more'))
  assert.ok(
    removed.some((c) => c.includes('--remove-label')),
    io.calls.map((c) => c.join(' ')).join('\n'),
  )
})

test('E1: --part creates the label pr:more before adding it', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, part: true }, config: NO_CUSTOMERS })
  const calls = io.calls.map((c) => c.join(' '))
  const createAt = calls.findIndex((c) => c.startsWith('gh label create pr:more'))
  const addAt = calls.findIndex((c) => c.includes('--add-label pr:more'))
  assert.ok(createAt >= 0 && addAt > createAt, calls.join('\n'))
})

test('E1: --part leaves the label alone when the ticket already carries it', () => {
  const io = prIo({
    'gh issue view 15': { ...ISSUE_15, labels: [...ISSUE_15.labels, { name: 'pr:more' }] },
  })
  pr(io, { args: { ...WITH, part: true }, config: NO_CUSTOMERS })
  assert.deepEqual(
    io.calls.filter((c) => c[1] === 'issue' && c[2] === 'edit'),
    [],
  )
})

test('E1: a ticket without the label is not edited on its last PR', () => {
  const io = prIo()
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  assert.deepEqual(
    io.calls.filter((c) => c[1] === 'issue' && c[2] === 'edit'),
    [],
  )
})

test('E1: --part with --by-person still marks the ticket and opens nothing', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, part: true, byPerson: true }, config: NO_CUSTOMERS })
  assert.deepEqual(created(io), [])
  assert.ok(io.calls.some((c) => c.includes('--add-label') && c.includes('pr:more')))
})

const MERGED = [
  { number: 40, headRefName: BRANCH_15, isCrossRepository: false },
  { number: 41, headRefName: 'feature/16-other', isCrossRepository: false },
]
// One response for every `gh pr list`: the open query (--head) must see none of them.
const withMerged = () =>
  prIo({
    'gh pr list': (args) => (args.includes('--head') ? [] : MERGED),
  })

test('PR k: a ticket with a merged PR opens the second one, named as such', () => {
  const io = withMerged()
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  const [open] = created(io)
  assert.ok(open, writeCalls(io).join('\n'))
  assert.match(open, /--title .*\(PR 2\)/)
  const body = Object.entries(io.writes).find(([path]) => path.includes('workampo-pr-15-2'))?.[1]
  assert.match(body ?? '', /^PRD #12\nTicket #15\nPR 2 of the ticket\n/)
})

test("PR k: the person's command names the part too", () => {
  const io = withMerged()
  pr(io, { args: { ...WITH, byPerson: true }, config: NO_CUSTOMERS })
  assert.match(io.output.join('\n'), /--title '[^']*\(PR 2\)'/)
})

test('PR k: the first PR of a ticket has no part in its title', () => {
  const io = prIo()
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  assert.doesNotMatch(created(io)[0], /\(PR \d+\)/)
})

const specWrites = (io) => Object.keys(io.writes).filter((path) => path.includes('companies.md'))
const addsSpec = (io) =>
  io.calls.some((c) => c[1] === 'add' && c.some((a) => a.includes('companies.md')))

test('E1: --part leaves @wip(#n) in the living specs: no tagging, no spec in the commit', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, part: true }, config: NO_CUSTOMERS })
  assert.deepEqual(specWrites(io), [])
  assert.ok(!addsSpec(io))
})

test('E1: the last PR (no --part) still turns @wip(#n) into @issue(#n) in the specs', () => {
  const io = prIo()
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  assert.equal(specWrites(io).length, 1)
  assert.ok(addsSpec(io))
})

// The comments go to the PR by its number: a branch name may also name a fork's PR.
const comments = (io) => io.calls.filter((c) => c[1] === 'pr' && c[2] === 'comment')

test('the App comments Plan and Progress on the PR by its number, and no request comment', () => {
  const io = prIo()
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  const calls = comments(io)
  for (const call of calls) {
    assert.equal(call[3], '50', call.join(' '))
    assert.ok(!call.includes(BRANCH_15), call.join(' '))
  }
  assert.equal(calls.length, 2, io.calls.map((c) => c.join(' ')).join('\n'))
})

test('on a PR already open, Plan and Progress go to its number', () => {
  const io = prIo({
    'gh pr list': [{ url: 'u', number: 61, isCrossRepository: false }],
    'gh api repos/worKampo/workampo/issues/61/comments': '',
    'gh api repos/worKampo/workampo/pulls/61/reviews': '',
  })
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  const calls = comments(io)
  assert.ok(calls.length > 0, io.calls.map((c) => c.join(' ')).join('\n'))
  for (const call of calls) assert.equal(call[3], '61', call.join(' '))
})

test('--dry-run in the App flow says it would open the PR and opens nor comments nothing', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, dryRun: true }, config: NO_CUSTOMERS })
  const out = io.output.join('\n')
  assert.match(out, /Would open the PR/)
  assert.doesNotMatch(out, /PR opened/)
  assert.deepEqual(created(io), [])
  assert.deepEqual(
    writeCalls(io).filter((c) => c.startsWith('gh pr comment')),
    [],
  )
  assert.doesNotMatch(out, /NaN/)
})

const asked = (io) =>
  comments(io).filter((c) => c.includes(REQUEST) || io.inputs.includes(`${REQUEST}\n`))
const APP_COMMENT = (body) =>
  `${JSON.stringify({ body, user: { login: `${CONFIG.github.agentsApp.name}[bot]`, type: 'Bot' } })}\n`
const OPEN_PR = [{ url: 'u', number: 61, isCrossRepository: false }]

test('a rerun on an open PR without a request and without a machine account token ticks nothing: the person ticks the box once', () => {
  const io = prIo({
    'gh pr list': OPEN_PR,
    ...boxResponses({ pr: 61, comments: [boxComment()] }),
  })
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  assert.deepEqual(patches(io), [])
  assert.deepEqual(requestPosts(io), [])
  assert.equal(io.inputs.filter((text) => text.trim() === REQUEST).length, 0)
  assert.deepEqual(asked(io), [])
  const out = io.output.join('\n')
  assert.match(out, /No machine account token/)
  assert.match(out, /person ticks CodeRabbit's Trigger review box on PR #61, once/)
})

test('a rerun on an open PR that already has the App request does not ask again', () => {
  const io = prIo({
    'gh pr list': OPEN_PR,
    'gh api repos/worKampo/workampo/issues/61/comments': APP_COMMENT(REQUEST),
  })
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  assert.equal(io.inputs.filter((text) => text.trim() === REQUEST).length, 0)
  assert.deepEqual(requestPosts(io), [])
  assert.doesNotMatch(io.output.join('\n'), /person ticks/)
})
