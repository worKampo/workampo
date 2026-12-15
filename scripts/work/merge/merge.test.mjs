import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CODERABBIT,
  fakeIo,
  HEAD,
  lines,
  prResponses,
  REPO,
} from '../review/review.test-support.mjs'

// Ticket 496, E2 and E3: `pnpm work merge <pr>`, the App merges a PR of a size:S or size:M ticket that
// touches no level 1 critical path when every gate passes, and otherwise says what is missing and
// merges nothing.
//
// Assumed contract, for the implementer: `export async function merge(io, { args, config })` in
// scripts/work/merge/merge.mjs, `args.numbers = [pr]`, reading the same GitHub endpoints `review`
// reads (the responses of review.test-support.mjs): the head SHA, the check runs and statuses, the
// PR's review comments (a thread is answered by a reply of the App), the open CodeQL alerts, the
// ticket's size label, the PR's files and diff, and the PR's issue comments, where the reviewer pass
// is a comment of the App whose body is `Reviewer pass: clean at <head sha>`. The merge itself is
// `gh pr merge` or `gh api --method PUT .../pulls/<pr>/merge`. A refusal may throw or log: the tests
// read both.

// The node:test equivalent of `it.fails`: green while the body still throws, red once the behaviour
// exists, so the mark is removed then.
const fails = (name, body) =>
  test(name, async () => {
    await assert.rejects(async () => body())
  })

const APP = { login: 'workampo-agents[bot]', type: 'Bot' }
const NO_CUSTOMERS = {
  github: {
    repository: 'worKampo/workampo',
    account: 'workampo-dev',
    agentsApp: { name: 'workampo-agents' },
  },
  work: { noCustomers: true },
}
const OFF = { ...NO_CUSTOMERS, work: {} }
const INLINE = {
  id: 101,
  user: CODERABBIT,
  path: 'scripts/work/work.mjs',
  line: 10,
  body: '**Minor**\n\n**Rename it.**',
}
const ANSWER = { id: 102, in_reply_to_id: 101, user: APP, body: `Fixed in abc1234: renamed.` }
const PASS = {
  id: 9,
  user: APP,
  created_at: '2026-12-14T11:00:00Z',
  body: `Reviewer pass: clean at ${HEAD}`,
}
const STALE_PASS = {
  ...PASS,
  body: 'Reviewer pass: clean at deadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
}
const GREEN = [
  { name: 'ci', status: 'completed', conclusion: 'success' },
  { name: 'CodeRabbit', status: 'completed', conclusion: 'success' },
]
const ALERT = {
  number: 3,
  rule: { id: 'js/x', severity: 'error' },
  most_recent_instance: { location: { path: 'a.mjs', start_line: 1 } },
}

// Every gate green by default; each case breaks one.
function mergeIo({
  checks = GREEN,
  threads = [INLINE, ANSWER],
  issueComments = [PASS],
  alerts = '',
  labels = ['size:M', 'type:chore'],
  files = ['scripts/work/review/review.mjs'],
  diff,
} = {}) {
  const responses = prResponses({
    checks,
    issueComments,
    alerts,
    labels,
    files,
    ...(diff && { diff }),
  })
  responses[`gh api ${REPO}/pulls/7/comments`] = lines(threads)
  responses[`gh api ${REPO}/pulls/7/reviews`] = lines([
    { id: 1, user: CODERABBIT, body: 'Walkthrough: nothing to fix.' },
  ])
  responses['gh pr merge'] = ''
  responses[`gh api --method PUT ${REPO}/pulls/7/merge`] = '{}'
  responses[`gh api -X PUT ${REPO}/pulls/7/merge`] = '{}'
  return fakeIo(responses)
}

const merges = (io) =>
  io.calls.some((c) => {
    const line = c.join(' ')
    return line.startsWith('gh pr merge') || /PUT .*pulls\/7\/merge/.test(line)
  })

// What the command printed or threw, whichever way it refuses.
async function runMerge(io, config = NO_CUSTOMERS) {
  // A URL until merge.mjs exists (knip resolves a literal specifier); T8 makes it a static import.
  const { merge } = await import(new URL('./merge.mjs', import.meta.url).href)
  try {
    await merge(io, { args: { numbers: [7] }, config })
  } catch (error) {
    io.output.push(error.message)
  }
  return io.output.join('\n')
}

const migration =
  'diff --git a/packages/db/migrations/0009_x.sql b/packages/db/migrations/0009_x.sql\n+++ b/packages/db/migrations/0009_x.sql\n@@ -0,0 +1 @@\n+ALTER TABLE x ADD COLUMN y TEXT;\n'

fails('E2: with every gate green and no level 1 path touched, the App merges', async () => {
  const io = mergeIo()
  const out = await runMerge(io)
  assert.ok(merges(io), out)
  assert.ok(io.calls.some((c) => c.join(' ').includes('7')))
})

fails('E3: a size:L ticket is not merged by the App; it says why and merges nothing', async () => {
  const io = mergeIo({ labels: ['size:L', 'type:chore'] })
  const out = await runMerge(io)
  assert.match(out, /size:L/)
  assert.ok(!merges(io), out)
})

fails('E3: an unanswered reviewer thread blocks the merge and is listed', async () => {
  const io = mergeIo({ threads: [INLINE] })
  const out = await runMerge(io)
  assert.match(out, /unanswered/i)
  assert.match(out, /101/)
  assert.ok(!merges(io), out)
})

fails('E3: red CI blocks the merge and names the failing check', async () => {
  const io = mergeIo({ checks: [{ name: 'ci', status: 'completed', conclusion: 'failure' }] })
  const out = await runMerge(io)
  assert.match(out, /CI/)
  assert.match(out, /\bci\b/)
  assert.ok(!merges(io), out)
})

fails('E3: no reviewer pass at the current head SHA blocks the merge', async () => {
  const none = mergeIo({ issueComments: [] })
  const outNone = await runMerge(none)
  assert.match(outNone, /reviewer pass/i)
  assert.ok(!merges(none), outNone)

  const stale = mergeIo({ issueComments: [STALE_PASS] })
  const outStale = await runMerge(stale)
  assert.match(outStale, /reviewer pass/i)
  assert.ok(!merges(stale), outStale)
})

fails('E3: a reviewer pass from someone who is not the App does not count', async () => {
  const stranger = { ...PASS, user: { login: 'someone', type: 'User' } }
  const io = mergeIo({ issueComments: [stranger] })
  const out = await runMerge(io)
  assert.match(out, /reviewer pass/i)
  assert.ok(!merges(io), out)
})

fails('E3: an open CodeQL alert blocks the merge', async () => {
  const io = mergeIo({ alerts: lines([ALERT]) })
  const out = await runMerge(io)
  assert.match(out, /CodeQL/)
  assert.ok(!merges(io), out)
})

fails(
  'E2: a diff that touches a level 1 path is left to the person, even in a size:M ticket',
  async () => {
    const io = mergeIo({ files: ['packages/db/migrations/0009_x.sql'], diff: migration })
    const out = await runMerge(io)
    assert.match(out, /level 1/i)
    assert.ok(!merges(io), out)
  },
)

fails('E3: it lists everything that is missing at once and merges nothing', async () => {
  const io = mergeIo({
    labels: ['size:L'],
    threads: [INLINE],
    checks: [{ name: 'ci', status: 'completed', conclusion: 'failure' }],
    issueComments: [],
    alerts: lines([ALERT]),
  })
  const out = await runMerge(io)
  for (const missing of [/size:L/, /unanswered/i, /CI/, /reviewer pass/i, /CodeQL/])
    assert.match(out, missing)
  assert.ok(!merges(io), out)
})

fails('E2: with work.noCustomers off, merge refuses even when every gate is green', async () => {
  const io = mergeIo()
  const out = await runMerge(io, OFF)
  assert.match(out, /noCustomers/)
  assert.ok(!merges(io), out)
})
