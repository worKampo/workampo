import assert from 'node:assert/strict'
import { test } from 'node:test'
import { putOnBranch } from './ticket-folder.mjs'

const BRANCH = 'feature/9-automation'
const record = () => {
  const calls = []
  return { calls, act: (command, args) => calls.push([command, ...args].join(' ')) }
}

test('putOnBranch: a folder already on the branch switches nothing but installs again', () => {
  const { calls, act } = record()
  assert.equal(putOnBranch({ dir: 'wip', current: BRANCH }, { branch: BRANCH, act }), false)
  assert.deepEqual(calls, ['pnpm install --config.confirm-modules-purge=false'])
})

test('putOnBranch: another branch switches the folder, then installs', () => {
  const { calls, act } = record()
  assert.equal(putOnBranch({ dir: 'wip', current: 'master' }, { branch: BRANCH, act }), true)
  assert.deepEqual(calls, [
    `git -C wip switch ${BRANCH}`,
    'pnpm install --config.confirm-modules-purge=false',
  ])
})

test('putOnBranch: a missing folder is pruned and added as a worktree, then installs', () => {
  const { calls, act } = record()
  assert.equal(putOnBranch({ dir: 'wip', current: null }, { branch: BRANCH, act }), true)
  assert.deepEqual(calls, [
    'git worktree prune',
    `git worktree add wip ${BRANCH}`,
    'pnpm install --config.confirm-modules-purge=false',
  ])
})

// Ticket 268: the install's output is captured (a failure still throws with the detail), not printed.
test('putOnBranch: pnpm install is not visible', { todo: 'ticket 268' }, () => {
  const options = []
  // biome-ignore lint/complexity/useMaxParams: act keeps io.run's (file, args, options).
  const act = (command, _args, option) => {
    if (command === 'pnpm') options.push(option ?? {})
  }
  putOnBranch({ dir: 'wip', current: BRANCH }, { branch: BRANCH, act })
  assert.equal(options.length, 1)
  assert.notEqual(options[0].isVisible, true)
})
