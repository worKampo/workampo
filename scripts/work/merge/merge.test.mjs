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
import { OWN_GATES } from './gates.mjs'
import { merge } from './merge.mjs'

// E2 and E3 of `pnpm work merge <pr>`: the App merges a PR of a size:S or size:M ticket that touches
// no level 1 critical path nor merge's own gates when every gate passes, and otherwise says what is
// missing and merges nothing. The fake answers the GitHub endpoints `review` reads
// (review.test-support.mjs). A refusal throws; `runMerge` reads what was printed or thrown.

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
// `check` and `check-pr` are the contexts .github/rulesets/master-checks.json requires.
const GREEN = [
  { name: 'ci', status: 'completed', conclusion: 'success' },
  { name: 'check', status: 'completed', conclusion: 'success' },
  { name: 'check-pr', status: 'completed', conclusion: 'success' },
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
  files = ['scripts/work/status/status.mjs'],
  diff,
  behind = '0',
  overrides = {},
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
  responses[`gh api ${REPO}/pulls/7 --jq .base.ref`] = 'master\n'
  responses[`gh api ${REPO}/compare/master...${HEAD}`] = `${behind}\n`
  responses['gh pr merge'] = ''
  responses[`gh api --method PUT ${REPO}/pulls/7/merge`] = '{}'
  responses[`gh api -X PUT ${REPO}/pulls/7/merge`] = '{}'
  return fakeIo({ ...responses, ...overrides })
}

const merges = (io) =>
  io.calls.some((c) => {
    const line = c.join(' ')
    return line.startsWith('gh pr merge') || /PUT .*pulls\/7\/merge/.test(line)
  })

// What the command printed or threw, whichever way it refuses.
async function runMerge(io, config = NO_CUSTOMERS) {
  try {
    await merge(io, { args: { numbers: [7] }, config })
  } catch (error) {
    io.output.push(error.message)
  }
  return io.output.join('\n')
}

const migration =
  'diff --git a/packages/db/migrations/0009_x.sql b/packages/db/migrations/0009_x.sql\n+++ b/packages/db/migrations/0009_x.sql\n@@ -0,0 +1 @@\n+ALTER TABLE x ADD COLUMN y TEXT;\n'

test('E2: with every gate green and no level 1 path touched, the App merges', async () => {
  const io = mergeIo()
  const out = await runMerge(io)
  assert.ok(merges(io), out)
  assert.ok(io.calls.some((c) => c.join(' ').includes('7')))
})

test('E3: a size:L ticket is not merged by the App; it says why and merges nothing', async () => {
  const io = mergeIo({ labels: ['size:L', 'type:chore'] })
  const out = await runMerge(io)
  assert.match(out, /size:L/)
  assert.ok(!merges(io), out)
})

test('E3: an unanswered reviewer thread blocks the merge and is listed', async () => {
  const io = mergeIo({ threads: [INLINE] })
  const out = await runMerge(io)
  assert.match(out, /unanswered/i)
  assert.match(out, /101/)
  assert.ok(!merges(io), out)
})

test('E3: red CI blocks the merge and names the failing check', async () => {
  const io = mergeIo({ checks: [{ name: 'ci', status: 'completed', conclusion: 'failure' }] })
  const out = await runMerge(io)
  assert.match(out, /CI/)
  assert.match(out, /\bci\b/)
  assert.ok(!merges(io), out)
})

test('E3: no reviewer pass at the current head SHA blocks the merge', async () => {
  const none = mergeIo({ issueComments: [] })
  const outNone = await runMerge(none)
  assert.match(outNone, /reviewer pass/i)
  assert.ok(!merges(none), outNone)

  const stale = mergeIo({ issueComments: [STALE_PASS] })
  const outStale = await runMerge(stale)
  assert.match(outStale, /reviewer pass/i)
  assert.ok(!merges(stale), outStale)
})

test('E3: a reviewer pass from someone who is not the App does not count', async () => {
  const stranger = { ...PASS, user: { login: 'someone', type: 'User' } }
  const io = mergeIo({ issueComments: [stranger] })
  const out = await runMerge(io)
  assert.match(out, /reviewer pass/i)
  assert.ok(!merges(io), out)
})

test('E3: an open CodeQL alert blocks the merge', async () => {
  const io = mergeIo({ alerts: lines([ALERT]) })
  const out = await runMerge(io)
  assert.match(out, /CodeQL/)
  assert.ok(!merges(io), out)
})

test('E2: a diff that touches a level 1 path is left to the person, even in a size:M ticket', async () => {
  const io = mergeIo({ files: ['packages/db/migrations/0009_x.sql'], diff: migration })
  const out = await runMerge(io)
  assert.match(out, /level 1/i)
  assert.ok(!merges(io), out)
})

test('E3: it lists everything that is missing at once and merges nothing', async () => {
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

test('E2: with work.noCustomers off, merge refuses even when every gate is green', async () => {
  const io = mergeIo()
  const out = await runMerge(io, OFF)
  assert.match(out, /noCustomers/)
  assert.ok(!merges(io), out)
})

test('E2: with work.noCustomers false, merge refuses before reading GitHub', async () => {
  const io = mergeIo()
  const out = await runMerge(io, { ...NO_CUSTOMERS, work: { noCustomers: false } })
  assert.match(out, /lo fusiona la persona/)
  assert.deepEqual(io.calls, [])
})

test('E2: the merge is a squash at the head SHA the gates were read at', async () => {
  const io = mergeIo()
  await runMerge(io)
  const call = io.calls.find((c) => c.includes('PUT'))
  assert.ok(call.includes('merge_method=squash'), call.join(' '))
  assert.ok(call.includes(`sha=${HEAD}`), call.join(' '))
})

test('E2: --dry-run reads every gate and merges nothing', async () => {
  const io = mergeIo()
  merge(io, { args: { numbers: [7], dryRun: true }, config: NO_CUSTOMERS })
  const out = io.output.join('\n')
  assert.match(out, /would be merged/)
  assert.ok(!merges(io), out)
})

test('E3: a pending check is not green, a skipped or neutral one is', async () => {
  const pending = mergeIo({ checks: [...GREEN, { name: 'e2e', status: 'in_progress' }] })
  const outPending = await runMerge(pending)
  assert.match(outPending, /CI is not green.*e2e \(in_progress\)/)
  assert.ok(!merges(pending), outPending)

  const skipped = mergeIo({
    checks: [
      ...GREEN,
      { name: 'deploy', status: 'completed', conclusion: 'skipped' },
      { name: 'notes', status: 'completed', conclusion: 'neutral' },
    ],
  })
  const outSkipped = await runMerge(skipped)
  assert.ok(merges(skipped), outSkipped)
})

test('E3: a commit status counts by its newest state; no check at all is not green', async () => {
  const failed = mergeIo({
    overrides: {
      [`gh api ${REPO}/commits/${HEAD}/statuses`]: lines([
        { context: 'legacy', state: 'failure' },
        { context: 'legacy', state: 'success' },
      ]),
    },
  })
  const outFailed = await runMerge(failed)
  assert.match(outFailed, /legacy \(failure\)/)
  assert.ok(!merges(failed), outFailed)

  const none = mergeIo({ checks: [] })
  const outNone = await runMerge(none)
  assert.match(outNone, /no check has run/)
  assert.ok(!merges(none), outNone)
})

test('E3: a ticket with no size label read is not merged', async () => {
  const io = mergeIo({ labels: ['type:chore'] })
  const out = await runMerge(io)
  assert.match(out, /size/)
  assert.ok(!merges(io), out)
})

test('E3: CodeQL alerts that cannot be read block the merge', async () => {
  const io = mergeIo({
    overrides: {
      [`gh api ${REPO}/code-scanning/alerts?ref=refs/pull/7/merge&state=open`]: () => {
        throw new Error('Resource not accessible by integration')
      },
    },
  })
  const out = await runMerge(io)
  assert.match(out, /CodeQL alerts not read/)
  assert.ok(!merges(io), out)
})

test('E2: a level 1 path whose diff only changes comments does not block', async () => {
  const comment = migration.replace('+ALTER TABLE x ADD COLUMN y TEXT;', '+-- why the column')
  const io = mergeIo({ files: ['packages/db/migrations/0009_x.sql'], diff: comment })
  const out = await runMerge(io)
  assert.ok(merges(io), out)
})

const projectDiff = (lines) =>
  `diff --git a/project.yaml b/project.yaml\n--- a/project.yaml\n+++ b/project.yaml\n@@ -33,3 +33,3 @@ work:\n${lines}\n`

test('E3: an S PR touching .github/rulesets/master.json is left to the person', async () => {
  const io = mergeIo({ labels: ['size:S'], files: ['.github/rulesets/master.json'] })
  const out = await runMerge(io)
  assert.match(out, /own gates; lo fusiona la persona: \.github\/rulesets\/master\.json/)
  assert.ok(!merges(io), out)
})

test("E3: a diff that changes project.yaml's noCustomers line is left to the person", async () => {
  const diff = projectDiff(' work:\n-  noCustomers: true\n+  noCustomers: false')
  const io = mergeIo({ files: ['project.yaml'], diff })
  const out = await runMerge(io)
  assert.match(out, /own gates; lo fusiona la persona: project\.yaml/)
  assert.ok(!merges(io), out)
})

test('E2: a project.yaml diff that leaves noCustomers alone does not block', async () => {
  const diff = projectDiff(
    ' work:\n-  unorderedPrds: [384, 390]\n+  unorderedPrds: [384, 390, 400]\n   noCustomers: true',
  )
  const io = mergeIo({ files: ['project.yaml'], diff })
  const out = await runMerge(io)
  assert.ok(merges(io), out)
})

test('E3: project.yaml with no readable diff counts as touching the switch', async () => {
  const io = mergeIo({
    files: ['project.yaml'],
    overrides: {
      [`gh api ${REPO}/pulls/7 -H Accept: application/vnd.github.diff`]: () => {
        throw new Error('diff too large')
      },
    },
  })
  const out = await runMerge(io)
  assert.match(out, /own gates/)
  assert.ok(!merges(io), out)
})

test("E3: a PR touching merge's own code, or renaming a file out of a gate, is left to the person", async () => {
  const own = mergeIo({ files: ['scripts/work/merge/merge.mjs'] })
  const outOwn = await runMerge(own)
  assert.match(outOwn, /own gates; lo fusiona la persona: scripts\/work\/merge\/merge\.mjs/)
  assert.ok(!merges(own), outOwn)

  const renamed = mergeIo({
    overrides: {
      [`gh api ${REPO}/pulls/7/files`]: lines([
        { filename: 'docs/old-rules.json', previous_filename: '.github/rulesets/master.json' },
      ]),
    },
  })
  const outRenamed = await runMerge(renamed)
  assert.match(outRenamed, /\.github\/rulesets\/master\.json/)
  assert.ok(!merges(renamed), outRenamed)
})

test('E3: every glob of the own gates blocks a file under it', async () => {
  for (const glob of OWN_GATES) {
    const file = glob.replace('**', 'x.yml')
    const io = mergeIo({ files: [file] })
    const out = await runMerge(io)
    assert.match(out, /own gates/, file)
    assert.ok(!merges(io), file)
  }
})

test('E3: a check the master ruleset requires that has not run at the head is not green', async () => {
  const io = mergeIo({ checks: GREEN.filter((c) => c.name !== 'check-pr') })
  const out = await runMerge(io)
  assert.match(out, /CI is not green.*check-pr \(missing\)/)
  assert.ok(!merges(io), out)
})

test('E3: a required context reported as a commit status counts as present', async () => {
  const io = mergeIo({
    checks: GREEN.filter((c) => c.name !== 'check-pr'),
    overrides: {
      [`gh api ${REPO}/commits/${HEAD}/statuses`]: lines([
        { context: 'check-pr', state: 'success' },
      ]),
    },
  })
  const out = await runMerge(io)
  assert.ok(merges(io), out)
})

test('E3: a head behind master is not merged; it says by how many commits', async () => {
  const io = mergeIo({ behind: '2' })
  const out = await runMerge(io)
  assert.match(out, /behind master by 2 commits/)
  assert.ok(!merges(io), out)

  const upToDate = mergeIo({ behind: '0' })
  const outUpToDate = await runMerge(upToDate)
  assert.ok(merges(upToDate), outUpToDate)
})

test('E3: a compare with master that cannot be read blocks the merge', async () => {
  const io = mergeIo({
    overrides: {
      [`gh api ${REPO}/compare/master...${HEAD}`]: () => {
        throw new Error('gh api failed: Not Found')
      },
    },
  })
  const out = await runMerge(io)
  assert.match(out, /master/)
  assert.ok(!merges(io), out)
})
