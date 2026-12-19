import assert from 'node:assert/strict'
import { test } from 'node:test'
import { copyEnv, unstagedPaths } from './staged-copy.mjs'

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
