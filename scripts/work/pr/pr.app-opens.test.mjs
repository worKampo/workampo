import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo, TOKEN, writeCalls } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { prResponses } from './pr.test-support.mjs'

// Ticket 496, E1: with `work.noCustomers` on, `pnpm work pr` opens the PR as the App and comments
// "@coderabbitai review". `--by-person` is the person's flow (the fallback). `--part` marks a ticket
// that has more PRs to come with the label `pr:more`.

// The node:test equivalent of `it.fails`: green while the body still throws, red once the behaviour
// exists, so the mark is removed then.
const fails = (name, body) =>
  test(name, async () => {
    await assert.rejects(async () => body())
  })

const NO_CUSTOMERS = { ...CONFIG, work: { ...CONFIG.work, noCustomers: true } }
const SPEC = 'Rule: invite @wip(#15)'
const FILES = { 'modules/_core/docs/companies.md': SPEC, 'summary.md': 'Adds invitations.' }
const PLAN = 'PRD #12 · Ticket #15\n\nDesign.'
const TASKS = '# Tasks\n\n| ID | Task |\n| --- | --- |\n| T1 | Do it |\n\nWaves: 1'
const REQUEST = '@coderabbitai review'

function prIo(overrides = {}) {
  return fakeIo(
    { ...prResponses({ plan: PLAN, tasks: TASKS }), ...overrides },
    { env: { GH_TOKEN: TOKEN }, files: FILES },
  )
}

const WITH = { numbers: [], bodyFile: 'summary.md' }
const created = (io) => writeCalls(io).filter((c) => c.startsWith('gh pr create'))
// The request may travel as an argument or on stdin (--body-file -).
const requestsReview = (io) =>
  io.inputs.some((text) => text.trim() === REQUEST) ||
  io.calls.some((c) => c[1] === 'pr' && c[2] === 'comment' && c.includes(REQUEST))

fails('E1: with work.noCustomers on, the App opens the PR itself', () => {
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

fails('E1: and it comments "@coderabbitai review" on the PR it opened, after opening it', () => {
  const io = prIo()
  pr(io, { args: WITH, config: NO_CUSTOMERS })
  assert.ok(requestsReview(io), io.calls.map((c) => c.join(' ')).join('\n'))
  const calls = io.calls.map((c) => c.join(' '))
  const openAt = calls.findIndex((c) => c.startsWith('gh pr create'))
  const commentAt = calls.findIndex((c) => c.startsWith('gh pr comment'))
  assert.ok(openAt >= 0 && commentAt > openAt, calls.join('\n'))
})

test('E1: with work.noCustomers off, pr still prints the command for the person and opens nothing', () => {
  const io = prIo()
  pr(io, { args: WITH, config: CONFIG })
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

fails('E1: --part marks the ticket with the label pr:more', () => {
  const io = prIo()
  pr(io, { args: { ...WITH, part: true }, config: NO_CUSTOMERS })
  const labelled = io.calls.filter((c) => c[1] === 'issue' && c.includes('pr:more'))
  assert.ok(
    labelled.some((c) => c.includes('--add-label') || c[2] === 'edit'),
    io.calls.map((c) => c.join(' ')).join('\n'),
  )
})

fails('E1: pr without --part removes pr:more from a ticket that carried it', () => {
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
