import assert from 'node:assert/strict'
import { test } from 'node:test'
import { failures, repoErrors } from './rules.check.mjs'

test('the rules of the repo say nothing when they pass, and what fails when they do not', async () => {
  const dir = import.meta.dirname
  assert.equal(await repoErrors(dir, { command: 'node --version' }), null)
  assert.match(await repoErrors(dir, { command: 'node --no-such-option' }), /no-such-option/)
})

test('a check that hangs is cut with all it started, and says so', {
  timeout: 30_000,
}, async () => {
  // It would go on for a minute: the test only ends in time if it is really cut.
  const command = 'node -e "setTimeout(Date, 60000)"'
  const errors = await repoErrors(import.meta.dirname, { command, limit: 1500 })
  assert.match(errors, /did not end in .* minutes and was cut/)
})

test('what fails is not lost among the tests that pass', () => {
  const passed = '✔ one that passes (1ms)\n'.repeat(5000)
  assert.equal(failures(`a.test.mjs: 401 lines\n${passed}`), 'a.test.mjs: 401 lines')
  assert.match(failures(passed), /said nothing/)
})
