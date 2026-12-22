import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joined, MAIN, slashes, workspaceGit } from '../_shared/work-test-support.mjs'
import { BOARD_API, fakeIo as fakeBareIo, IDENTITY, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { close } from './close.mjs'

// pnpm work always holds the App token by the time a command runs.
const fakeIo = (responses) => fakeBareIo(responses, { env: { GH_TOKEN: 'x' } })

const FF = `git -C ${slashes(MAIN)} merge --ff-only --no-overwrite-ignore origin/master`
const responses = {
  ...IDENTITY,
  ...BOARD_API,
  ...workspaceGit(),
  'git fetch': '',
  'gh issue view 15': { number: 15, url: ISSUE_15.url, state: 'OPEN' },
  'gh issue close': '',
  'gh issue comment': '',
  'gh pr list': [
    { number: 40, state: 'MERGED', url: 'u40', headRefName: 'feature/15-x' },
    { number: 41, state: 'OPEN', url: 'u41', headRefName: 'feature/99-other' },
  ],
}
const pr15 = (state) => ({
  'gh pr list': [{ number: 42, state, url: 'https://x/pull/42', headRefName: 'bugfix/15-x' }],
})

test('close: completed with the learning, idempotent, and --dry-run writes nothing', () => {
  const io = fakeIo(responses)
  close(io, { args: { numbers: [15], learning: 'Check X first' }, config: CONFIG })
  const [closing] = io.calls.filter((c) => c[1] === 'issue' && c[2] === 'close')
  assert.deepEqual(closing.slice(0, 7), [
    'gh',
    'issue',
    'close',
    '15',
    '--repo',
    'worKampo/workampo',
    '--reason',
  ])
  assert.equal(closing[7], 'completed')
  assert.match(closing[9], /Proposed learning: Check X first/)
  assert.ok(writeCalls(io).some((c) => c.endsWith('O-Done')))

  const again = fakeIo({
    ...responses,
    'gh issue view 15': { number: 15, url: ISSUE_15.url, state: 'CLOSED' },
  })
  close(again, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(!writeCalls(again).some((c) => c.startsWith('gh issue close')))

  const dry = fakeIo(responses)
  close(dry, { args: { numbers: [15], dryRun: true }, config: CONFIG })
  assert.deepEqual(writeCalls(dry), [])
  assert.match(
    dry.output.join('\n'),
    /Would run: gh issue close 15 [\s\S]*Would move the board card to Done/,
  )
})

test('close: after closing the issue and moving the card it fast-forwards master in the main folder', async () => {
  const io = fakeIo(responses)
  await close(io, { args: { numbers: [15] }, config: CONFIG })
  const calls = joined(io)
  const moved = calls.findIndex((c) => c.endsWith('O-Done'))
  const merge = calls.indexOf(FF)
  assert.ok(moved >= 0 && moved < merge, calls.join('\n'))
})

test('close: an issue already closed still fast-forwards master', async () => {
  const io = fakeIo({
    ...responses,
    'gh issue view 15': { number: 15, url: ISSUE_15.url, state: 'CLOSED' },
  })
  await close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(joined(io).includes(FF), joined(io).join('\n'))
})

test('close: a dirty main folder or one on another branch is left as it is, and close says why', async () => {
  for (const state of [{ mainStatus: ' M a.md\n' }, { mainBranch: 'feature/15-x' }]) {
    const io = fakeIo({ ...responses, ...workspaceGit(state) })
    await close(io, { args: { numbers: [15] }, config: CONFIG })
    assert.ok(!joined(io).some((c) => / merge /.test(c)), joined(io).join('\n'))
    assert.ok(writeCalls(io).some((c) => c.endsWith('O-Done')))
    assert.match([...io.output, ...io.warnings].join('\n'), /master/)
  }
})

test('close --dry-run does not fetch or merge in the main folder', async () => {
  const io = fakeIo(responses)
  await close(io, { args: { numbers: [15], dryRun: true }, config: CONFIG })
  assert.ok(!joined(io).some((c) => /^git (-C \S+ )?(fetch|merge) /.test(c)))
  assert.match(
    slashes(io.output.join('\n')),
    /Would run: git -C \S+ merge --ff-only --no-overwrite-ignore origin\/master/,
  )
})

test('close: a ticket whose PR is open or closed unmerged is left open, its card unmoved', () => {
  for (const state of ['OPEN', 'CLOSED']) {
    const io = fakeIo({ ...responses, ...pr15(state) })
    assert.throws(
      () => close(io, { args: { numbers: [15] }, config: CONFIG }),
      /pull\/42.*not merged/,
    )
    assert.deepEqual(writeCalls(io), [])
  }
})

test('close: a merged PR, or none at all, lets the ticket close', () => {
  for (const prs of [pr15('MERGED'), { 'gh pr list': [] }]) {
    const io = fakeIo({ ...responses, ...prs })
    close(io, { args: { numbers: [15] }, config: CONFIG })
    assert.ok(writeCalls(io).some((c) => c.startsWith('gh issue close')))
  }
})

test('close: an already closed ticket keeps the learning as a comment and is not closed again', () => {
  const io = fakeIo({
    ...responses,
    'gh issue view 15': { number: 15, url: ISSUE_15.url, state: 'CLOSED' },
    ...pr15('OPEN'),
  })
  close(io, { args: { numbers: [15], learning: 'Check X first' }, config: CONFIG })
  const calls = writeCalls(io)
  assert.ok(!calls.some((c) => c.startsWith('gh issue close')))
  assert.ok(calls.some((c) => /^gh issue comment 15 .*Proposed learning: Check X first/.test(c)))
  assert.ok(joined(io).includes(FF))
})

test('close: the newest PR of the ticket decides, an older closed one does not block', () => {
  const io = fakeIo({
    ...responses,
    'gh pr list': [
      { number: 30, state: 'CLOSED', url: 'u30', headRefName: 'bugfix/15-x' },
      { number: 42, state: 'MERGED', url: 'u42', headRefName: 'bugfix/15-x' },
    ],
  })
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(writeCalls(io).some((c) => c.startsWith('gh issue close')))
})

test('close: a full page of PRs with none of the ticket is not read as no PR', () => {
  const page = Array.from({ length: 1000 }, (_, i) => ({
    number: i + 1,
    state: 'MERGED',
    url: `u${i}`,
    headRefName: 'feature/99-other',
  }))
  const io = fakeIo({ ...responses, 'gh pr list': page })
  assert.throws(() => close(io, { args: { numbers: [15] }, config: CONFIG }), /cannot be checked/)
  assert.deepEqual(writeCalls(io), [])
})
