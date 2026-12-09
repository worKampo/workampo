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

test('rejected in any code file of apps, modules and packages', () => {
  for (const path of [
    'apps/web/src/main.tsx',
    'modules/_core/src/app/use-cases/client.ts',
    'modules/_core/src/domain/rules.ts',
    'modules/_core/src/server/db/schema.ts',
    'packages/ui/src/index.ts',
    `${DB}/access/_shared/db/x.ts`,
  ]) {
    assert.equal(databaseTypeErrors({ path, text }).length, 1, path)
  }
})

test('exemptions are anchored and files that are not code are ignored', () => {
  for (const path of [
    'modules/_core/src/server/db/user.d1.repo.ts',
    `${DB}/_shared/db/x.ts`,
    `${DB}/_shared/rate-limit/x.ts`,
    'apps/api/src/_shared/db/x.ts',
    'apps/api/worker-configuration.d.ts',
    'packages/ui/README.md',
  ]) {
    assert.deepEqual(databaseTypeErrors({ path, text }), [], path)
  }
})
