import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SETTINGS, TICKET2 } from '../start/two-folders.test-support.mjs'
import { fakeIo } from '../test-support/fake-io.mjs'
import { itFails } from '../test-support/it-fails.mjs'
import { MAIN, slashes, TICKET_DIR } from '../work-test-support.mjs'
import * as folder from './ticket-folder.mjs'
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
test('putOnBranch: pnpm install is not visible', () => {
  const options = []
  // biome-ignore lint/complexity/useMaxParams: act keeps io.run's (file, args, options).
  const act = (command, _args, option) => {
    if (command === 'pnpm') options.push(option ?? {})
  }
  putOnBranch({ dir: 'wip', current: BRANCH }, { branch: BRANCH, act })
  assert.equal(options.length, 1)
  assert.notEqual(options[0].isVisible, true)
})

// Ticket 450 decision 12: a ticket folder gets the main folder's .claude/settings.local.json.
const MAIN_SETTINGS = `${slashes(MAIN)}/.claude/settings.local.json`
const copying = (files) => fakeIo({}, { files })

itFails(
  'copyLocalSettings: copies the main folder settings.local.json into the ticket folder',
  () => {
    const io = copying({ [MAIN_SETTINGS]: SETTINGS })
    folder.copyLocalSettings(io, { dir: TICKET_DIR, main: MAIN })
    assert.deepEqual(io.writes, {
      [`${slashes(TICKET_DIR)}/.claude/settings.local.json`]: SETTINGS,
    })
  },
)

itFails('copyLocalSettings: a changed file is copied again over the old one', () => {
  const old = `${slashes(TICKET_DIR)}/.claude/settings.local.json`
  const io = copying({ [MAIN_SETTINGS]: SETTINGS, [old]: '{}' })
  folder.copyLocalSettings(io, { dir: TICKET_DIR, main: MAIN })
  assert.equal(io.writes[old], SETTINGS)
})

itFails('copyLocalSettings: writes nothing when the main folder has none', () => {
  const io = copying({})
  folder.copyLocalSettings(io, { dir: TICKET_DIR, main: MAIN })
  assert.deepEqual(io.writes, {})
})

itFails('copyLocalSettings: works for ticket2 as for ticket', () => {
  const io = copying({ [MAIN_SETTINGS]: SETTINGS })
  folder.copyLocalSettings(io, { dir: TICKET2, main: MAIN })
  assert.deepEqual(Object.keys(io.writes), [`${TICKET2}/.claude/settings.local.json`])
})
