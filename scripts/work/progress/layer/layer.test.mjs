// Note 618: `pnpm work progress` with no number closes a layer before the PR: the PR title of
// .work/pr-<n>.md with its length, a warning for what is missing, and the PR size.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BEHIND, FETCH } from '../../pr/pr.test-support.mjs'
import { fakeIo } from '../../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG } from '../../test-support/fixtures.mjs'
import { progress } from '../progress.mjs'

const KNIP = 'node scripts/checks/knip.mjs'
const BUDGET = 'pnpm exec turbo run build --filter=@workampo/web'
const MERGE = 'git merge --no-edit --no-overwrite-ignore origin/master'
const ioOf = (files, overrides = {}) =>
  fakeIo(
    {
      'git branch --show-current': `${BRANCH_15}\n`,
      'git status --porcelain': '',
      [FETCH]: '',
      [BEHIND]: '0\n',
      'git diff': 'src/a.ts\0',
      [KNIP]: '',
      [BUDGET]: '',
      ...overrides,
    },
    { files, env: { GH_TOKEN: 'app-token' } },
  )
const run = (files, { io = ioOf(files), ...args } = {}) => {
  progress(io, { args: { numbers: [], ...args }, config: CONFIG })
  return io
}
const FILE = { '.work/pr-15.md': '# feat(members): invite by email\n\nAdds invitations.\n' }

test('progress with no number runs knip and the JS budget, then shows the PR title and size', () => {
  const io = run(FILE)
  assert.deepEqual(
    io.calls.slice(4, 6).map((call) => call.join(' ')),
    [KNIP, BUDGET],
  )
  assert.deepEqual(io.warnings, [])
  assert.deepEqual(io.output.slice(0, 3), [
    '✓ unused code',
    '✓ JS budget',
    'PR title (30/93): feat(members): invite by email',
  ])
  assert.match(io.output.at(-1), /^PR size: 1 reviewable files/)
})

test('a failed knip or budget fails progress, after the title and the size are shown', () => {
  const failed = new Error('node scripts failed: Unused exports (1)')
  let io
  assert.throws(() => {
    io = ioOf(FILE, { [KNIP]: failed })
    run(FILE, { io })
  }, /^Error: ✗ unused code: node scripts failed: Unused exports \(1\)$/)
  assert.ok(io.calls.some((call) => call.join(' ') === BUDGET))
  assert.match(io.output.at(-1), /^PR size: 1 reviewable files/)
})

test('progress with no number warns when the PR file is missing', () => {
  const io = run({ '.work/pr-14.md': '# feat: another ticket\n\nx\n' })
  assert.match(io.warnings[0], /^No \.work\/pr-15\.md: write the PR's title on its first line/)
})

test('progress with no number warns on a long or non-conventional title and an empty summary', () => {
  const long = `feat: ${'x'.repeat(90)}`
  const io = run({ '.work/pr-15.md': `${long}\n` })
  assert.equal(io.output[2], `PR title (96/93): ${long}`)
  assert.match(io.warnings[0], /96 characters, more than 93/)
  assert.match(io.warnings[1], /summary under the title is empty/)
  assert.match(run({ '.work/pr-15.md': 'Invitar por email\n\nx' }).warnings[0], /not conventional/)
})

test('progress takes --body-file only with a PR number', () => {
  assert.throws(() => run({}, { bodyFile: 'p.md' }), /--body-file only with the PR number/)
})

const at = (io, text) => io.calls.findIndex((call) => call.join(' ').startsWith(text))

const INSTALL = 'pnpm install --config.confirm-modules-purge=false'

test('progress with no number merges master and installs what it brought before the checks (N#580)', () => {
  const io = run(FILE, { io: ioOf(FILE, { [BEHIND]: '2\n', [MERGE]: '', [INSTALL]: '' }) })
  assert.ok(at(io, FETCH) < at(io, MERGE))
  assert.ok(at(io, MERGE) < at(io, INSTALL))
  assert.ok(at(io, INSTALL) < at(io, KNIP))
  assert.match(io.output.join('\n'), /2 commits behind master: merging origin\/master/)
})

test('with uncommitted changes progress warns and does not merge master', () => {
  const io = run(FILE, { io: ioOf(FILE, { 'git status --porcelain': ' M a.mjs\n' }) })
  assert.equal(at(io, FETCH), -1)
  assert.match(io.warnings.join('\n'), /Uncommitted changes: master was not merged/)
})

test('with master up to date progress installs nothing', () => {
  assert.equal(at(run(FILE), INSTALL), -1)
})

// CodeRabbit on PR #622: --dry-run fetched, merged and ran the checks.
test('progress --dry-run fetches, merges and checks nothing, and says what it would run', () => {
  const io = run(FILE, { io: ioOf(FILE, { [BEHIND]: '2\n' }), dryRun: true })
  for (const command of [FETCH, MERGE, INSTALL, KNIP, BUDGET])
    assert.equal(at(io, command), -1, command)
  const said = io.output.join('\n')
  for (const command of [MERGE, INSTALL, KNIP, BUDGET])
    assert.ok(said.includes(`Would run: ${command}`), command)
  assert.ok(!said.includes('✓'))
})
