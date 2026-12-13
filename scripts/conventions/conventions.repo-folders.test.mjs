import assert from 'node:assert/strict'
import { test } from 'node:test'
import { providerHostErrors } from './api-rules.mjs'
import { layerFolderErrors } from './structure-rules.mjs'

const SHARED = 'modules/_core/src/server/use-cases/_shared'

// Ticket 368: expected failures until the rules learn the new paths; remove each `todo` when its rule changes.
const AFTER_368 = { todo: 'ticket 368: the rule changes in T2/T3' }

// T2 removes this todo: layerFolderErrors drops the _shared/ exception.
test('a repo in _shared/rate-limit/ is reported', AFTER_368, () => {
  assert.equal(layerFolderErrors([`${SHARED}/rate-limit/rate-limit.d1.repo.ts`]).length, 1)
})

// T2 removes this todo: layerFolderErrors drops the _shared/ exception.
test('a repo in _shared/tenancy/ is reported', AFTER_368, () => {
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

// T3 removes this todo: api.workos.com is allowed only in access/identity/workos-.
test('the WorkOS host is accepted in its adapter under access/identity/', AFTER_368, () => {
  const text = "fetch('https://api.workos.com/user_management')"
  const path = 'modules/_core/src/server/use-cases/access/identity/workos-provider.ts'

  assert.deepEqual(providerHostErrors({ path, text }), [])
})
