// Note 618: `pnpm work progress` with no number closes a layer before the PR: the PR title of
// .work/pr-<n>.md with its length, a warning for what is missing, and the PR size.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG } from '../test-support/fixtures.mjs'
import { progress } from './progress.mjs'

const KNIP = 'node scripts/checks/knip.mjs'
const BUDGET = 'pnpm exec turbo run build --filter=@workampo/web'
const run = (files, args = {}) => {
  const io = fakeIo(
    {
      'git branch --show-current': `${BRANCH_15}\n`,
      'git diff': 'src/a.ts\0',
      [KNIP]: '',
      [BUDGET]: '',
    },
    { files },
  )
  progress(io, { args: { numbers: [], ...args }, config: CONFIG })
  return io
}
const FILE = { '.work/pr-15.md': '# feat(members): invite by email\n\nAdds invitations.\n' }

test('progress with no number runs knip and the JS budget, then shows the PR title and size', () => {
  const io = run(FILE)
  assert.deepEqual(
    io.calls.slice(1, 3).map((call) => call.join(' ')),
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
    io = fakeIo(
      {
        'git branch --show-current': `${BRANCH_15}\n`,
        'git diff': 'src/a.ts\0',
        [KNIP]: failed,
        [BUDGET]: '',
      },
      { files: FILE },
    )
    progress(io, { args: { numbers: [] }, config: CONFIG })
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
