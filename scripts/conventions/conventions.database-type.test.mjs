import assert from 'node:assert/strict'
import { test } from 'node:test'
import { databaseTypeErrors } from './api-rules.mjs'

const DB = 'modules/_core/src/server/use-cases'
const text = 'env: { DB_GLOBAL: D1Database }'

test('the D1Database type only in repos and _shared/db/, never in logic or routes', () => {
  assert.equal(databaseTypeErrors({ path: `${DB}/access/session/me/me.logic.ts`, text }).length, 1)
  assert.equal(databaseTypeErrors({ path: `${DB}/access/session/me/me.route.ts`, text }).length, 1)
  assert.equal(databaseTypeErrors({ path: 'apps/api/src/index.ts', text }).length, 1)
  assert.deepEqual(databaseTypeErrors({ path: `${DB}/access/_repo/user.d1.repo.ts`, text }), [])
  assert.deepEqual(databaseTypeErrors({ path: `${DB}/_shared/db/global-db-env.ts`, text }), [])
  assert.deepEqual(databaseTypeErrors({ path: `${DB}/_shared/db/d1-global-db.ts`, text }), [])
})

test('_shared/rate-limit/ is left out: a critical path built on D1 (ADR-0073)', () => {
  assert.deepEqual(databaseTypeErrors({ path: `${DB}/_shared/rate-limit/rate-limit.ts`, text }), [])
})

test('the neutral type is fine anywhere', () => {
  assert.deepEqual(
    databaseTypeErrors({
      path: `${DB}/access/session/me/me.logic.ts`,
      text: 'env: GlobalDbEnv',
    }),
    [],
  )
})
