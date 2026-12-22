// Note 618: `pnpm work progress` with no number closes a layer before the PR: the PR title of
// .work/pr-<n>.md with its length, a warning for what is missing, and the PR size.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG } from '../test-support/fixtures.mjs'
import { progress } from './progress.mjs'

const run = (files, args = {}) => {
  const io = fakeIo(
    {
      'git branch --show-current': `${BRANCH_15}\n`,
      'git diff': 'src/a.ts\0',
    },
    { files },
  )
  progress(io, { args: { numbers: [], ...args }, config: CONFIG })
  return io
}

test('progress with no number shows the PR title with its length, then the PR size', () => {
  const io = run({ '.work/pr-15.md': '# feat(members): invite by email\n\nAdds invitations.\n' })
  assert.deepEqual(io.warnings, [])
  assert.equal(io.output[0], 'PR title (30/93): feat(members): invite by email')
  assert.match(io.output.at(-1), /^PR size: 1 reviewable files/)
})

test('progress with no number warns when the PR file is missing', () => {
  const io = run({ '.work/pr-14.md': '# feat: another ticket\n\nx\n' })
  assert.match(io.warnings[0], /^No \.work\/pr-15\.md: write the PR's title on its first line/)
})

test('progress with no number warns on a long or non-conventional title and an empty summary', () => {
  const long = `feat: ${'x'.repeat(90)}`
  const io = run({ '.work/pr-15.md': `${long}\n` })
  assert.equal(io.output[0], `PR title (96/93): ${long}`)
  assert.match(io.warnings[0], /96 characters, more than 93/)
  assert.match(io.warnings[1], /summary under the title is empty/)
  assert.match(run({ '.work/pr-15.md': 'Invitar por email\n\nx' }).warnings[0], /not conventional/)
})

test('progress takes --body-file only with a PR number', () => {
  assert.throws(() => run({}, { bodyFile: 'p.md' }), /--body-file only with the PR number/)
})
