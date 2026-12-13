import assert from 'node:assert/strict'
import { test } from 'node:test'
import { providerHostErrors } from './api-rules.mjs'
import { layerFolderErrors } from './structure-rules.mjs'

const SHARED = 'modules/_core/src/server/use-cases/_shared'

test('a repo in _shared/rate-limit/ is reported', () => {
  assert.equal(layerFolderErrors([`${SHARED}/rate-limit/rate-limit.d1.repo.ts`]).length, 1)
})

test('a repo in _shared/tenancy/ is reported', () => {
  assert.equal(layerFolderErrors([`${SHARED}/tenancy/shard.d1.repo.ts`]).length, 1)
})

test('the repos of _shared/_repo/ are accepted', () => {
  assert.deepEqual(
    layerFolderErrors([
      `${SHARED}/_repo/shard.d1.repo.ts`,
      `${SHARED}/_repo/rate-limit-counter.d1.repo.ts`,
    ]),
    [],
  )
})

test('the WorkOS host is accepted in its adapter under access/identity/', () => {
  const text = "fetch('https://api.workos.com/user_management')"
  const path = 'modules/_core/src/server/use-cases/access/identity/workos-provider.ts'

  assert.deepEqual(providerHostErrors({ path, text }), [])
})
