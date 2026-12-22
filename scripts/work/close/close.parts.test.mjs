import assert from 'node:assert/strict'
import { test } from 'node:test'
import { workspaceGit } from '../_shared/work-test-support.mjs'
import { BOARD_API, fakeIo as fakeBareIo, IDENTITY, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { close } from './close.mjs'

// Ticket 496, E5: a ticket delivered in several PRs. While it carries the label `pr:more`, `close`
// does not close it, and says the last PR is missing.

const fakeIo = (responses) => fakeBareIo(responses, { env: { GH_TOKEN: 'x' } })
const merged = (number, branch) => ({
  number,
  state: 'MERGED',
  url: `https://x/pull/${number}`,
  headRefName: branch,
})
const responses = (labels) => ({
  ...IDENTITY,
  ...BOARD_API,
  ...workspaceGit(),
  'git fetch': '',
  'gh issue view 15': { number: 15, url: ISSUE_15.url, state: 'OPEN', labels },
  'gh issue close': '',
  'gh issue comment': '',
  // The first and the second PR of the ticket are merged; the third is still to be made.
  'gh pr list': [merged(40, 'feature/15-x'), merged(41, 'feature/15-x')],
})
const PR_MORE = [{ name: 'size:L' }, { name: 'pr:more' }]
const closes = (io) => writeCalls(io).some((c) => c.startsWith('gh issue close'))

test('E5: a ticket with its second PR merged and pr:more is not closed, and the last PR is named missing', () => {
  const io = fakeIo(responses(PR_MORE))
  let said = ''
  try {
    close(io, { args: { numbers: [15] }, config: CONFIG })
  } catch (error) {
    said = error.message
  }
  said += io.output.join('\n')
  assert.match(said, /last PR/i)
  assert.ok(!closes(io), writeCalls(io).join('\n'))
  assert.ok(!writeCalls(io).some((c) => c.endsWith('O-Done')))
})

// Bringing master up to date after a part's merge is fine: only closing and moving cards are not.
test('E5: nothing moves to Done and the PRD is not closed while the last PR is missing', () => {
  const io = fakeIo(responses(PR_MORE))
  try {
    close(io, { args: { numbers: [15] }, config: CONFIG })
  } catch {
    // Refusing may throw or only log: the writes below are what matters.
  }
  assert.deepEqual(
    writeCalls(io).filter((c) => /issue close|item-edit/.test(c)),
    [],
  )
})

test('E5: once the last PR has merged and pr:more is gone, close closes the ticket as always', () => {
  const io = fakeIo(responses([{ name: 'size:L' }]))
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(closes(io))
})

// `pnpm work pr` removes pr:more when it prepares the last PR, before that PR merges: while any PR of
// the ticket's branch is open, close refuses, even when a newer one has merged.
const open = (number, branch) => ({ ...merged(number, branch), state: 'OPEN' })
const listing = (all, opened) => (args) => (args.includes('open') ? opened : all)

test('a ticket with an open PR of its branch is not closed, even with a newer PR merged', () => {
  const prs = [open(40, 'feature/15-x'), merged(41, 'feature/15-x')]
  const io = fakeIo({
    ...responses([{ name: 'size:L' }]),
    'gh pr list': listing(prs, [prs[0]]),
  })
  assert.throws(() => close(io, { args: { numbers: [15] }, config: CONFIG }), /pull\/40.*open/)
  assert.ok(!closes(io), writeCalls(io).join('\n'))
  assert.deepEqual(writeCalls(io), [])
})

test("an open PR from a fork's branch of the same name does not hold the ticket", () => {
  const prs = [merged(41, 'feature/15-x')]
  const fork = { ...open(43, 'feature/15-x'), isCrossRepository: true }
  const io = fakeIo({ ...responses([{ name: 'size:L' }]), 'gh pr list': listing(prs, [fork]) })
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(closes(io))
})

test('open PRs that cannot be read close nothing', () => {
  const prs = [merged(41, 'feature/15-x')]
  const failing = (args) => {
    if (args.includes('open')) throw new Error('HTTP 502')
    return JSON.stringify(prs)
  }
  const io = fakeIo({ ...responses([{ name: 'size:L' }]), 'gh pr list': failing })
  assert.throws(() => close(io, { args: { numbers: [15] }, config: CONFIG }), /HTTP 502/)
  assert.deepEqual(writeCalls(io), [])
})
