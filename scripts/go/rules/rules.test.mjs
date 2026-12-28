import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from '../ticket/ticket.test-support.mjs'

const LONG = 'a.test.mjs: 401 lines, more than 400'

test('what breaks a rule of the repo is fixed before the PR is opened', async () => {
  const { run, did, store } = world({ repoErrors: [LONG] })
  assert.equal((await run()).outcome, 'done')
  assert.deepEqual(did('check repo', 'fix', 'open PR', 'merge'), [
    ...['check repo', 'fix', 'check repo', 'open PR', 'merge sha2'],
  ])
  assert.equal(store.get('ci.log'), LONG)
})

test('a fix of the CI is uploaded only once it keeps the rules of the repo', async () => {
  const { run, did } = world({ ci: ['e2e'], repoErrors: [undefined, LONG] })
  assert.equal((await run()).outcome, 'done')
  const calls = did('check repo', 'fix', 'push', 'open PR', 'merge')
  assert.deepEqual(calls.slice(calls.indexOf('open PR')), [
    ...['open PR', 'fix', 'check repo', 'fix', 'check repo', 'push', 'merge sha3'],
  ])
})

test('what the agent sees nothing wrong in is for the CI to say, and what it cannot fix stops it', async () => {
  const nothing = world({ repoErrors: [LONG], agent: { fix: [() => {}] } })
  assert.equal((await nothing.run()).outcome, 'done')
  assert.deepEqual(nothing.did('check repo', 'fix', 'open PR'), ['check repo', 'fix', 'open PR'])
  const always = world({ repoErrors: Array(9).fill(LONG) })
  const { outcome, why } = await always.run()
  assert.deepEqual([outcome, why], ['skipped', 'No consigue cumplir las normas del repo.'])
  assert.deepEqual(always.did('open PR'), [])
})
