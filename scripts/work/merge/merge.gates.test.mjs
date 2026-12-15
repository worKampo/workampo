import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ANSWER,
  APP,
  INLINE,
  mergeIo,
  merges,
  PASS,
  REVIEW,
  runMerge,
  SECURITY_PASS,
  SUITES,
} from './merge.test-support.mjs'

// The gates a security review added to `pnpm work merge`: wider own gates, the security pass for
// level 2, a CodeRabbit review, no changes requested, every check suite done, one size label and a
// PR on master.

// One real file under each own gate: what CI and merge run, so a PR cannot change its own judge.
const OWN = [
  'scripts/work/status/status.mjs',
  'scripts/lib/critical-paths.mjs',
  'package.json',
  'apps/api/package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.npmrc',
  '.github/rulesets/master.json',
  '.github/workflows/ci.yml',
  '.github/labels.yml',
  '.claude/settings.json',
  '.claude/hooks/no-entra.mjs',
  'project.yaml',
  '.coderabbit.yaml',
  'turbo.json',
  'apps/web/turbo.json',
  'biome.json',
  'biome.jsonc',
  '.dependency-cruiser.cjs',
  'knip.json',
  'lefthook.yml',
  '.gitleaks.toml',
  '.jscpd.json',
  'commitlint.config.mjs',
  'tsconfig.base.json',
  'apps/api/tsconfig.json',
  'modules/_core/vitest.config.ts',
  'apps/web/playwright.config.ts',
]

test('B3: every file under an own gate is left to the person', async () => {
  for (const file of OWN) {
    const io = mergeIo({ labels: ['size:S'], files: [file] })
    const out = await runMerge(io)
    assert.match(out, /own gates; lo fusiona la persona/, file)
    assert.ok(out.includes(file), file)
    assert.ok(!merges(io), file)
  }
})

test('B3: any change of project.yaml is an own gate, not only its noCustomers line', async () => {
  const io = mergeIo({
    files: ['project.yaml'],
    contents: { 'project.yaml': { before: 'a: 1\n', after: 'a: 2\n' } },
  })
  const out = await runMerge(io)
  assert.match(out, /own gates; lo fusiona la persona: project\.yaml/)
  assert.ok(!merges(io), out)
})

test('B3: product code and docs outside every gate still merge', async () => {
  const io = mergeIo({ files: ['apps/web/src/main.tsx', 'docs/glossary.md'] })
  const out = await runMerge(io)
  assert.ok(merges(io), out)
})

const WRANGLER = 'apps/api/wrangler.jsonc'
const level2 = (before, after) => ({
  files: [WRANGLER],
  contents: { [WRANGLER]: { before, after } },
})

test('a level 2 diff needs the security pass at the head too', async () => {
  const io = mergeIo({ ...level2('{"a": 1}\n', '{"a": 2}\n'), issueComments: [PASS] })
  const out = await runMerge(io)
  assert.match(out, /security/)
  assert.match(out, /--reviewer-clean security/)
  assert.ok(!merges(io), out)

  const both = mergeIo({
    ...level2('{"a": 1}\n', '{"a": 2}\n'),
    issueComments: [PASS, SECURITY_PASS],
  })
  const outBoth = await runMerge(both)
  assert.ok(merges(both), outBoth)
})

test('the security pass does not replace the plain one, and counts only by the App', async () => {
  const alone = mergeIo({ ...level2('{"a": 1}\n', '{"a": 2}\n'), issueComments: [SECURITY_PASS] })
  const outAlone = await runMerge(alone)
  assert.match(outAlone, /No reviewer pass at the head/)
  assert.ok(!merges(alone), outAlone)

  const stranger = { ...SECURITY_PASS, user: { login: 'someone', type: 'User' } }
  const io = mergeIo({ ...level2('{"a": 1}\n', '{"a": 2}\n'), issueComments: [PASS, stranger] })
  const out = await runMerge(io)
  assert.match(out, /security/)
  assert.ok(!merges(io), out)
})

test('a level 2 file whose change is only comments needs no security pass', async () => {
  const io = mergeIo({ ...level2('{"a": 1}\n', '// why\n{"a": 1}\n'), issueComments: [PASS] })
  const out = await runMerge(io)
  assert.ok(merges(io), out)
})

test('a PR with no review nor review comment by CodeRabbit is not merged', async () => {
  const io = mergeIo({ reviews: [], threads: [] })
  const out = await runMerge(io)
  assert.match(out, /CodeRabbit/)
  assert.ok(!merges(io), out)

  const commented = mergeIo({ reviews: [], threads: [INLINE, ANSWER] })
  const outCommented = await runMerge(commented)
  assert.ok(merges(commented), outCommented)
})

const PERSON = { login: 'workampo-dev', type: 'User' }
const byPerson = (id, state) => ({ id, user: PERSON, state, body: '' })

test('a reviewer whose latest review requests changes blocks the merge', async () => {
  const requested = mergeIo({ reviews: [REVIEW, byPerson(2, 'CHANGES_REQUESTED')] })
  const out = await runMerge(requested)
  assert.match(out, /[Cc]hanges requested.*workampo-dev/)
  assert.ok(!merges(requested), out)

  // A comment after it does not withdraw it.
  const commented = mergeIo({
    reviews: [REVIEW, byPerson(2, 'CHANGES_REQUESTED'), byPerson(3, 'COMMENTED')],
  })
  const outCommented = await runMerge(commented)
  assert.ok(!merges(commented), outCommented)

  for (const state of ['APPROVED', 'DISMISSED']) {
    const later = mergeIo({
      reviews: [REVIEW, byPerson(2, 'CHANGES_REQUESTED'), byPerson(3, state)],
    })
    const outLater = await runMerge(later)
    assert.ok(merges(later), `${state}: ${outLater}`)
  }
})

const suite = ({ slug = 'github-actions', status, conclusion = null, count = 1 }) => ({
  id: 9,
  app: { slug },
  status,
  conclusion,
  latest_check_runs_count: count,
})

test('every check suite at the head must be completed; an app that runs nothing is not waited for', async () => {
  const pending = mergeIo({ suites: [...SUITES, suite({ status: 'in_progress' })] })
  const out = await runMerge(pending)
  assert.match(out, /CI is not green.*github-actions/)
  assert.ok(!merges(pending), out)

  // An Actions suite with no run yet is a workflow about to start.
  const starting = mergeIo({ suites: [...SUITES, suite({ status: 'queued', count: 0 })] })
  const outStarting = await runMerge(starting)
  assert.ok(!merges(starting), outStarting)

  const failed = mergeIo({
    suites: [...SUITES, suite({ status: 'completed', conclusion: 'action_required' })],
  })
  const outFailed = await runMerge(failed)
  assert.ok(!merges(failed), outFailed)

  // The default suites hold Renovate's, queued with no run, as on every commit of this repo.
  const quiet = mergeIo()
  const outQuiet = await runMerge(quiet)
  assert.ok(merges(quiet), outQuiet)
})

test('a ticket with two size labels is refused; exactly one is required', async () => {
  const io = mergeIo({ labels: ['size:S', 'size:M'] })
  const out = await runMerge(io)
  assert.match(out, /size:S.*size:M|size:M.*size:S/)
  assert.match(out, /exactly one/)
  assert.ok(!merges(io), out)

  const one = mergeIo({ labels: ['size:S'] })
  const outOne = await runMerge(one)
  assert.ok(merges(one), outOne)
})

test('a PR whose base is not master is refused', async () => {
  const io = mergeIo({ base: 'release' })
  const out = await runMerge(io)
  assert.match(out, /base.*release/i)
  assert.ok(!merges(io), out)
})

test('the App identity of the pass is checked with its type too', async () => {
  const user = { ...PASS, user: { ...APP, type: 'User' } }
  const io = mergeIo({ issueComments: [user] })
  const out = await runMerge(io)
  assert.match(out, /reviewer pass/i)
  assert.ok(!merges(io), out)
})
