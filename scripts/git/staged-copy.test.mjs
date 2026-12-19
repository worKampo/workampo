import assert from 'node:assert/strict'
import { test } from 'node:test'
import { copyEnv, isOwnCopy, unstagedPaths } from './staged-copy.mjs'

test('the copy runs without the GIT_* variables a hook gets, which point at the folder', () => {
  const env = copyEnv({ PATH: 'p', GIT_INDEX_FILE: 'i', GIT_DIR: 'd', GIT_CONFIG_COUNT: '1' })
  assert.deepEqual(env, { PATH: 'p', GIT_CONFIG_COUNT: '1' })
})

test('unstaged paths are the changed tracked files and the untracked ones', () => {
  const git = (args) => (args[0] === 'diff' ? 'a.ts\0b.md\0' : 'new.ts\0')
  assert.deepEqual(unstagedPaths(git), ['a.ts', 'b.md', 'new.ts'])
  assert.deepEqual(
    unstagedPaths(() => ''),
    [],
  )
})

test('isOwnCopy: only a detached worktree of this repo at that path is the copy', () => {
  const list = [
    'worktree /dev/repo\nHEAD 1\nbranch refs/heads/master',
    'worktree /dev/repo-staged\nHEAD 1\ndetached',
    'worktree /dev/other-staged\nHEAD 1\nbranch refs/heads/feature/1-x',
  ].join('\n\n')
  assert.equal(isOwnCopy(list, '/dev/repo-staged'), true)
  assert.equal(isOwnCopy(list, '/dev/other-staged'), false)
  assert.equal(isOwnCopy(list, '/dev/clone-staged'), false)
})
