import assert from 'node:assert/strict'
import { test } from 'node:test'
import { failures, repoErrors } from './folder.check.mjs'

test('the rules of the repo say nothing when they pass, and what fails when they do not', async () => {
  const dir = import.meta.dirname
  assert.equal(await repoErrors(dir, 'node --version'), null)
  assert.match(await repoErrors(dir, 'node --no-such-option'), /no-such-option/)
})

test('what fails is not lost among the tests that pass', () => {
  const passed = '✔ one that passes (1ms)\n'.repeat(5000)
  assert.equal(failures(`a.test.mjs: 401 lines\n${passed}`), 'a.test.mjs: 401 lines')
  assert.match(failures(passed), /said nothing/)
})
