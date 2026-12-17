import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { BEHIND, FETCH, prFakeIo, prResponses } from './pr.test-support.mjs'

// Ticket 521: pnpm work pr brings the branch up to date with master before the check and the push.
// --no-overwrite-ignore: a local ignored file where master adds a tracked one stops the merge.
const MERGE = 'git merge --no-edit --no-overwrite-ignore origin/master'
const MERGING = 'git rev-parse -q --verify MERGE_HEAD'
const ARGS = { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' }
const prIo = (overrides = {}) =>
  prFakeIo(
    { ...prResponses({ plan: 'Design.', tasks: '# Tasks' }), ...overrides },
    { env: { GH_TOKEN: TOKEN }, files: { 'summary.md': 'Adds invitations.' } },
  )
const at = (io, text) => io.calls.findIndex((call) => call.join(' ').startsWith(text))

test('a branch up to date with master is not merged, and master is fetched once', () => {
  const io = prIo()
  pr(io, { args: ARGS, config: CONFIG })
  assert.ok(!writeCalls(io).includes(MERGE))
  assert.equal(writeCalls(io).filter((call) => call === FETCH).length, 1)
})

test('a branch behind master merges origin/master before the check and the push', () => {
  const io = prIo({ [BEHIND]: '3\n', [MERGE]: '' })
  pr(io, { args: ARGS, config: CONFIG })
  assert.ok(at(io, FETCH) < at(io, MERGE))
  assert.ok(at(io, MERGE) < at(io, 'pnpm check'))
  assert.ok(at(io, MERGE) < at(io, 'git push'))
  assert.match(io.output.join('\n'), /3 commits behind master: merging origin\/master/)
})

test('a conflict aborts the merge, names the files and stops before the check and the push', () => {
  const io = prIo({
    [BEHIND]: '2\n',
    [MERGE]: new Error('CONFLICT'),
    [MERGING]: 'abc\n',
    'git diff --name-only --diff-filter=U': 'scripts/a.mjs\ndocs/b.md\n',
    'git merge --abort': '',
  })
  assert.throws(
    () => pr(io, { args: ARGS, config: CONFIG }),
    /conflicts in: scripts\/a\.mjs, docs\/b\.md\. The merge was aborted/,
  )
  assert.ok(at(io, 'git merge --abort') > at(io, MERGE))
  assert.equal(at(io, 'pnpm check'), -1)
  assert.equal(at(io, 'git push'), -1)
})

test('one commit behind is said in the singular', () => {
  const io = prIo({ [BEHIND]: '1\n', [MERGE]: '' })
  pr(io, { args: ARGS, config: CONFIG })
  assert.match(io.output.join('\n'), /1 commit behind master/)
})

test('a merge git refuses before starting is not aborted and keeps git own reason', () => {
  const io = prIo({
    [BEHIND]: '1\n',
    [MERGE]: new Error('untracked working tree files would be overwritten by merge'),
    [MERGING]: new Error('exit 1'),
  })
  assert.throws(
    () => pr(io, { args: ARGS, config: CONFIG }),
    /failed, the branch is as it was: untracked working tree files would be overwritten/,
  )
  assert.equal(at(io, 'git merge --abort'), -1)
  assert.equal(at(io, 'git push'), -1)
})

test('a merge git started but could not commit (a hook) is aborted, with git own reason', () => {
  const io = prIo({
    [BEHIND]: '1\n',
    [MERGE]: new Error('commit-msg hook failed'),
    [MERGING]: 'abc\n',
    'git diff --name-only --diff-filter=U': '',
    'git merge --abort': '',
  })
  assert.throws(
    () => pr(io, { args: ARGS, config: CONFIG }),
    /did not finish: commit-msg hook failed\. The merge was aborted/,
  )
  assert.ok(at(io, 'git merge --abort') > at(io, MERGE))
  assert.equal(at(io, 'git push'), -1)
})

test('dependencies are installed after the merge and before the check, on every run', () => {
  const io = prIo({ [BEHIND]: '2\n', [MERGE]: '' })
  pr(io, { args: ARGS, config: CONFIG })
  assert.ok(at(io, MERGE) < at(io, 'pnpm install'))
  assert.ok(at(io, 'pnpm install') < at(io, 'pnpm check'))
  const upToDate = prIo()
  pr(upToDate, { args: ARGS, config: CONFIG })
  assert.ok(at(upToDate, 'pnpm install') < at(upToDate, 'pnpm check'))
})

test('a dry run says it would merge and merges nothing', () => {
  const io = prIo({ [BEHIND]: '1\n' })
  pr(io, { args: { ...ARGS, dryRun: true }, config: CONFIG })
  assert.equal(at(io, MERGE), -1)
  assert.match(io.output.join('\n'), /git merge --no-edit --no-overwrite-ignore origin\/master/)
})
