import assert from 'node:assert/strict'
import { test } from 'node:test'
import { merge } from './merge.mjs'
import {
  ALERT,
  CODEQL_RUN,
  GREEN,
  HEAD,
  INLINE,
  lines,
  mergeIo,
  merges,
  NO_CUSTOMERS,
  PASS,
  REPO,
  runMerge,
} from './merge.test-support.mjs'

// E2 and E3 of `pnpm work merge <pr>`: the App merges a PR of a size:S or size:M ticket that touches
// no level 1 critical path nor merge's own gates when every gate passes, and otherwise says what is
// missing and merges nothing. The fakes: merge.test-support.mjs.

const OFF = { ...NO_CUSTOMERS, work: {} }
const STALE_PASS = {
  ...PASS,
  body: 'Reviewer pass: clean at deadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
}
const MIGRATION = 'packages/db/migrations/0009_x.sql'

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
  const io = mergeIo({
    files: [{ status: 'A', path: MIGRATION }],
    contents: { [MIGRATION]: { before: null, after: 'ALTER TABLE x ADD COLUMN y TEXT;\n' } },
  })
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

test('E2: a level 1 path whose base and head differ only in comments does not block', async () => {
  const sql = 'ALTER TABLE x ADD COLUMN y TEXT;\n'
  const io = mergeIo({
    files: [MIGRATION],
    contents: { [MIGRATION]: { before: sql, after: `-- why the column\n${sql}` } },
  })
  const out = await runMerge(io)
  assert.ok(merges(io), out)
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

test('E3: no CodeQL check run at the head is not green', async () => {
  const io = mergeIo({ checks: GREEN.filter((c) => c !== CODEQL_RUN) })
  const out = await runMerge(io)
  assert.match(out, /CI is not green.*CodeQL \(missing\)/)
  assert.ok(!merges(io), out)

  // A run named CodeQL by another app is not CodeQL's.
  const forged = mergeIo({
    checks: [...GREEN.filter((c) => c !== CODEQL_RUN), { ...CODEQL_RUN, app: { slug: 'x' } }],
  })
  const outForged = await runMerge(forged)
  assert.match(outForged, /CodeQL \(missing\)/)
  assert.ok(!merges(forged), outForged)
})

test('E3: an S PR that moves a glob of the critical paths is the person`s merge', async () => {
  const file = 'docs/procedures/critical-paths.md'
  const io = mergeIo({ labels: ['size:S'], files: [file] })
  const out = await runMerge(io)
  assert.match(out, /own gates; lo fusiona la persona: docs\/procedures\/critical-paths\.md/)
  assert.ok(!merges(io), out)
})

test('E3: an S PR that touches what the deploy runs (wrangler) is the person`s merge', async () => {
  const io = mergeIo({ labels: ['size:S'], files: ['apps/api/wrangler.jsonc'] })
  const out = await runMerge(io)
  assert.match(out, /own gates; lo fusiona la persona: apps\/api\/wrangler\.jsonc/)
  assert.ok(!merges(io), out)
})

test('E3: an own gate matches whatever the case of its path (Windows checkouts)', async () => {
  for (const file of ['.Claude/settings.json', 'Scripts/work/merge/x.mjs', 'AGENTS.MD']) {
    const io = mergeIo({ labels: ['size:S'], files: [file] })
    const out = await runMerge(io)
    assert.ok(out.includes(`own gates; lo fusiona la persona: ${file}`), out)
    assert.ok(!merges(io), file)
  }
})

test('E3: a path that differs only by case from another one is refused and named', async () => {
  const added = 'apps/web/src/Main.tsx'
  const master = ['apps/web/src/main.tsx']
  const io = mergeIo({ files: [added], trees: { head: [...master, added], master } })
  const out = await runMerge(io)
  assert.match(out, /differ only by case.*lo fusiona la persona: apps\/web\/src\/Main\.tsx/)
  assert.ok(out.includes('apps/web/src/main.tsx'), out)
  assert.ok(!merges(io), out)

  // A folder of another case lands in the same folder on a Windows checkout.
  const folder = 'Apps/web/src/x.tsx'
  const other = mergeIo({ files: [folder], trees: { head: [...master, folder], master } })
  const outOther = await runMerge(other)
  assert.match(outOther, /differ only by case.*lo fusiona la persona: Apps\/web\/src\/x\.tsx/)
  assert.ok(!merges(other), outOther)
})
