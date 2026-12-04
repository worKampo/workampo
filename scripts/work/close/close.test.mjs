import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BOARD_API,
  CONFIG,
  fakeIo as fakeBareIo,
  IDENTITY,
  ISSUE_15,
  joined,
  MAIN,
  slashes,
  workspaceGit,
  writeCalls,
} from '../work-test-support.mjs'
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
}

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
