import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'
import { pr } from '../pr.mjs'
import { prFakeIo, prResponses } from '../pr.test-support.mjs'
import { prTitle, TITLE_MAX } from './pr-text.mjs'

// Ticket 532: the PR title is the agent's, in English; the issue's title is in Spanish.
const FILES = { 'summary.md': 'Adds invitations.' }
const prIo = (overrides = {}) =>
  prFakeIo(
    { ...prResponses({ plan: 'Design.', tasks: '# Tasks' }), ...overrides },
    { env: { GH_TOKEN: TOKEN }, files: FILES },
  )
const ran = (io, words) => io.calls.some((call) => words.every((word) => call.includes(word)))

test('the PR title is the given conventional one, with its part from the second PR', () => {
  assert.equal(prTitle('  feat(companies): invite by email '), 'feat(companies): invite by email')
  assert.equal(prTitle('fix: login fails', 2), 'fix: login fails (PR 2)')
  assert.equal(prTitle('fix: login fails (PR 3)', 3), 'fix: login fails (PR 3)')
})

test('a missing, blank or non-conventional title is refused', () => {
  for (const title of [undefined, '', '   '])
    assert.throws(() => prTitle(title), /needs --title "<type>: <subject>".*in English/)
  assert.throws(() => prTitle('Invitar por email'), /not conventional/)
  assert.throws(() => prTitle('feat:', 2), /not conventional/)
})

test('a title over 93 characters is refused, counting the part', () => {
  const longest = `feat: ${'x'.repeat(TITLE_MAX - 6)}`
  assert.equal(prTitle(longest), longest)
  assert.throws(() => prTitle(`${longest}y`), /94 characters, more than 93: GitHub adds " \(#N\)"/)
  assert.throws(() => prTitle(longest, 2), /100 characters, more than 93/)
})

test('pr without --title stops before check, any commit and the push', () => {
  const io = prIo()
  assert.throws(
    () => pr(io, { args: { numbers: [], bodyFile: 'summary.md' }, config: CONFIG }),
    /needs --title/,
  )
  assert.equal(ran(io, ['pnpm', 'check']), false)
  assert.equal(ran(io, ['git', 'commit']), false)
  assert.equal(ran(io, ['git', 'push']), false)
})

test('pr again on an open PR needs no --title', () => {
  const io = prIo({
    'gh pr list': [{ url: 'https://github.com/worKampo/workampo/pull/50', number: 50 }],
    'gh api repos/worKampo/workampo/issues/50/comments': [],
  })
  pr(io, { args: { numbers: [] }, config: CONFIG })
  assert.equal(ran(io, ['pr', 'create']), false)
})
