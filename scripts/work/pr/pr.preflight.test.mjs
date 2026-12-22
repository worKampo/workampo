import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { prFakeIo, prResponses } from './pr.test-support.mjs'
import { preflightErrors } from './pr-text/pr-text.mjs'

// Note 553: every failure of what pr asks is said in one run, before anything changes.
const ran = (io, words) => io.calls.some((call) => words.every((word) => call.includes(word)))

test('pr says every missing piece at once and stops before check, any commit and the push', () => {
  const io = prFakeIo(
    {
      ...prResponses({ plan: 'Design.', tasks: '# Tasks' }),
      'git status --porcelain': ' M a.ts\n',
      'gh issue view 15': { ...ISSUE_15, labels: [{ name: 'type:feature' }] },
    },
    { env: { GH_TOKEN: TOKEN }, files: {} },
  )
  assert.throws(
    () => pr(io, { args: { numbers: [], title: 'Invitar por email' }, config: CONFIG }),
    (error) =>
      [
        /changed nothing; fix all of these first/,
        /uncommitted changes/,
        /summary is empty/,
        /not conventional/,
        /no area: label/,
        /no size: label/,
      ].every((pattern) => pattern.test(error.message)),
  )
  assert.equal(ran(io, ['pnpm', 'check']), false)
  assert.equal(ran(io, ['git', 'commit']), false)
  assert.equal(ran(io, ['git', 'push']), false)
})

test('an open PR needs no title nor summary, but the issue still needs its labels', () => {
  const issue = { number: 15, labels: [{ name: 'type:chore' }, { name: 'area:x' }] }
  assert.deepEqual(preflightErrors({ isOpen: true, isSummaryEmpty: true, issue }), [
    'Issue #15 has no size: label, which CI checks: pnpm work issue edit 15 --label size:<value>.',
  ])
})
