import assert from 'node:assert/strict'
import { test } from 'node:test'
import { providerHostErrors } from '../api-rules/api-rules.mjs'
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
  const path =
    'modules/_core/src/server/use-cases/access/identity/workos-provider/workos-provider.ts'

  assert.deepEqual(providerHostErrors({ path, text }), [])
})

const COMPANIES = 'modules/_core/src/server/use-cases/companies'

test('a repo in one feature folder right under _repo/ is accepted', () => {
  assert.deepEqual(layerFolderErrors([`${COMPANIES}/_repo/units/unit-tree.d1.repo.ts`]), [])
})

test('a repo two folders under _repo/ is reported', () => {
  assert.equal(layerFolderErrors([`${COMPANIES}/_repo/units/tree/unit-tree.d1.repo.ts`]).length, 1)
})

test('a repo in a feature folder whose parent is not _repo/ is reported', () => {
  assert.equal(layerFolderErrors([`${COMPANIES}/units/tree/unit-tree.d1.repo.ts`]).length, 1)
})

test('an _api/ file keeps to the _api/ folder itself', () => {
  assert.equal(
    layerFolderErrors(['modules/_core/src/app/use-cases/companies/_api/units/units.api.ts']).length,
    1,
  )
})
