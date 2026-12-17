import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { prFakeIo, prResponses } from './pr.test-support.mjs'

// Ticket 496: the part decision is made when the PR is prepared; a rerun with the PR open keeps it.
const FILES = {
  'modules/_core/docs/companies.md': 'Rule: invite @wip(#15)',
  'summary.md': 'Adds invitations.',
}
const MORE = { ...ISSUE_15, labels: [...ISSUE_15.labels, { name: 'pr:more' }] }
const prIo = (overrides = {}) =>
  prFakeIo(
    { ...prResponses({ plan: 'Design.', tasks: '# Tasks' }), ...overrides },
    { env: { GH_TOKEN: TOKEN }, files: FILES },
  )

test('pr again on an open PR without --part neither tags the specs nor edits pr:more', () => {
  const io = prIo({
    'gh issue view 15': MORE,
    'gh pr list': [{ url: 'https://github.com/worKampo/workampo/pull/50', number: 50 }],
    'gh api repos/worKampo/workampo/issues/50/comments': [],
  })
  pr(io, { args: { numbers: [], title: 'feat: invite by email' }, config: CONFIG })
  assert.deepEqual(
    io.calls.filter((c) => c[1] === 'issue' && c[2] === 'edit'),
    [],
  )
  assert.deepEqual(io.writes, {})
  assert.ok(!io.calls.some((c) => c[0] === 'git' && c[1] === 'add'))
})

test('the printed rerun instruction carries --part when the PR is partial', () => {
  const io = prIo()
  pr(io, {
    args: { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md', part: true },
    config: CONFIG,
  })
  assert.match(io.output.join('\n'), /runs pnpm work pr --part again/)
  const last = prIo()
  pr(last, {
    args: { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' },
    config: CONFIG,
  })
  assert.match(last.output.join('\n'), /runs pnpm work pr again/)
})
