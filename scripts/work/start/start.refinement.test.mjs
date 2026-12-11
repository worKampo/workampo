import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeCalls } from '../test-support/fake-io.mjs'
import {
  BRANCH_15,
  COMMENTS,
  CONFIG,
  commentsOf,
  ISSUE_15,
  PROGRESS,
} from '../test-support/fixtures.mjs'
import { inMain } from '../work-test-support.mjs'
import { start } from './start.mjs'
import {
  effects,
  MASTER_SHA,
  RECENT_REFINEMENT,
  refinementComment,
  said,
  startIo,
  TICKET,
} from './start.test-support.mjs'

const OLD_REFINEMENT = refinementComment('2026-11-03T10:00:00Z')
const withComments = (comments) => ({
  [COMMENTS]: commentsOf([{ number: 15, comments }]),
})
const startedWrites = (io) =>
  effects(io).filter((c) =>
    /^(git (-C \S+ )?(switch|add|commit|push|branch --no-track|worktree add)|gh project)/.test(c),
  )
const createsBranch = (io) => startedWrites(io).some((c) => c.startsWith('git branch --no-track'))
const patchCall = (io) =>
  io.calls.find((call) => call.includes('PATCH') && call.join(' ').includes('issues/comments/901'))

test('start reads the refinement and starts as today when it is recent with no later commit', async () => {
  const io = startIo()
  await start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(io.calls.some((call) => call.join(' ').includes('issues/15/comments')))
  assert.ok(createsBranch(io), startedWrites(io).join('\n'))
  assert.equal(patchCall(io), undefined)
})

test('start goes on with an old refinement and no later commit, without touching the comment (ADR-0092)', async () => {
  const io = startIo(withComments([OLD_REFINEMENT]))
  await start(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(createsBranch(io), startedWrites(io).join('\n'))
  assert.equal(patchCall(io), undefined)
  assert.doesNotMatch(said(io), /days old/)
})

test('start stops on an old refinement only for a later commit, saying --refined-ok, before any write', async () => {
  const io = startIo({
    ...withComments([OLD_REFINEMENT]),
    'gh issue view 15': { ...ISSUE_15, body: 'Changes `scripts/work/work.mjs`.' },
    'git log':
      'commit 2222222bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb 2026-11-11T08:00:00+01:00\n\nscripts/work/work.mjs\n',
  })
  await assert.rejects(
    async () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    (error) => {
      assert.match(error.message, /master commit 2222222 touches scripts\/work\/work\.mjs\./)
      assert.doesNotMatch(error.message, /days old/)
      assert.match(error.message, /Definition of Ready/)
      assert.match(error.message, /--refined-ok/)
      return true
    },
  )
  assert.deepEqual(startedWrites(io), [])
  assert.deepEqual(io.writes, {})
})

test('start on a ticket whose branch exists resumes it without the refinement check', async () => {
  const readsComments = (io) =>
    io.calls.some((call) => call.join(' ').includes('issues/15/comments'))
  const local = startIo({
    ...withComments([OLD_REFINEMENT]),
    'git for-each-ref': `${BRANCH_15}\n`,
    [`git show ${BRANCH_15}:.work/PROGRESS.md`]: PROGRESS,
    [`git cat-file -e ${BRANCH_15}:.work/PROGRESS.md`]: '',
  })
  await start(local, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(!readsComments(local))
  assert.ok(startedWrites(local).includes(`git worktree add ${TICKET} ${BRANCH_15}`))
  assert.ok(!createsBranch(local))

  const remote = startIo({
    ...withComments([OLD_REFINEMENT]),
    'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n`,
  })
  await start(remote, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(!readsComments(remote))
  assert.ok(
    startedWrites(remote).includes(`git branch --no-track ${BRANCH_15} origin/${BRANCH_15}`),
  )
})

test('start stops on a later master commit to a named path, read from the real git log format', async () => {
  const log = [
    'commit 1111111aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa 2026-11-12T08:00:00+01:00',
    '',
    'apps/web/src/x.ts',
    '',
    'commit 2222222bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb 2026-11-11T08:00:00+01:00',
    '',
    'scripts/work/work.test.mjs',
    'README.md',
    '',
  ].join('\n')
  const io = startIo({
    'gh issue view 15': {
      ...ISSUE_15,
      body: 'Changes `scripts/work/work.mjs`, tests in `work.test.mjs`, served at `/api`.',
    },
    'git log': log,
  })
  await assert.rejects(
    async () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    (error) => {
      assert.match(error.message, /master commit 2222222 touches scripts\/work\/work\.test\.mjs\./)
      assert.doesNotMatch(error.message, /1111111|README/)
      return true
    },
  )
  const gitLog = io.calls.find((call) => call[1] === 'log')
  assert.deepEqual(gitLog.slice(gitLog.indexOf('--') + 1), [
    'scripts/work/work.mjs',
    ':(glob)**/work.test.mjs',
  ])
  assert.deepEqual(startedWrites(io), [])
})

test('start branches from the exact master commit the refinement check saw, fetching once', async () => {
  const io = startIo({
    'gh issue view 15': { ...ISSUE_15, body: 'Changes `scripts/work/work.mjs`.' },
  })
  await start(io, { args: { numbers: [15] }, config: CONFIG })
  const lines = inMain(io)
  const fetches = lines.filter((c) => c.startsWith('git fetch'))
  assert.deepEqual(fetches, [
    'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master',
  ])
  const fetchAt = lines.indexOf(fetches[0])
  const revParseAt = lines.indexOf('git rev-parse origin/master')
  const logAt = lines.findIndex((c) => c.startsWith('git log'))
  assert.ok(fetchAt < revParseAt && revParseAt < logAt, lines.join('\n'))
  assert.ok(lines[logAt].includes(` ${MASTER_SHA} -- `), lines[logAt])
  assert.ok(lines.includes(`git branch --no-track ${BRANCH_15} ${MASTER_SHA}`), lines.join('\n'))
})

test('start stops without a "Refinement" comment and says so', async () => {
  const stranger = { ...RECENT_REFINEMENT, user: { login: 'someone', type: 'User' } }
  const io = startIo(withComments([stranger]))
  await assert.rejects(
    async () => start(io, { args: { numbers: [15] }, config: CONFIG }),
    /no "Refinement" comment/i,
  )
  assert.deepEqual(startedWrites(io), [])
})

test('start --refined-ok goes on after the review and dates the "Refinement" comment today', async () => {
  const io = startIo({ ...withComments([OLD_REFINEMENT]), 'gh api': '{}' })
  await start(io, { args: { numbers: [15], refinedOk: true }, config: CONFIG })
  const patch = patchCall(io)
  assert.ok(patch, io.calls.map((call) => call.join(' ')).join('\n'))
  assert.equal(patch[0], 'gh')
  assert.match([...patch, ...io.inputs].join('\n'), /## Refinement \(2026-11-18\)/)
  assert.ok(createsBranch(io))
})

test('start --refined-ok --dry-run only prints the comment update', async () => {
  const io = startIo({ ...withComments([OLD_REFINEMENT]), 'gh api': '{}' })
  await start(io, { args: { numbers: [15], refinedOk: true, dryRun: true }, config: CONFIG })
  assert.equal(patchCall(io), undefined)
  assert.deepEqual(writeCalls(io), [])
  assert.match(io.output.join('\n'), /Would[^\n]*issues\/comments\/901/)
})
