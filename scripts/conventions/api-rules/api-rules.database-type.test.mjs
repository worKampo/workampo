import assert from 'node:assert/strict'
import { test } from 'node:test'
import { databaseBindingErrors, databaseTypeErrors } from './api-rules.mjs'

const DB = 'modules/_core/src/server/use-cases'
const SERVER_DB = 'packages/server/src/db'
const text = 'env: { DB_GLOBAL: D1Database }'

test('the D1Database type only in repos, never in logic or routes', () => {
  assert.equal(databaseTypeErrors({ path: `${DB}/access/session/me/me.logic.ts`, text }).length, 1)
  assert.equal(databaseTypeErrors({ path: `${DB}/access/session/me/me.route.ts`, text }).length, 1)
  assert.equal(databaseTypeErrors({ path: 'apps/api/src/index.ts', text }).length, 1)
  assert.deepEqual(databaseTypeErrors({ path: `${DB}/access/_repo/user.d1.repo.ts`, text }), [])
})

test('the D1Database type is fine in packages/server/src/db/, the D1 clients', () => {
  for (const file of ['global-db-env.ts', 'd1-global-db.ts', 'd1-shard-db.ts', 'x.ts']) {
    assert.deepEqual(databaseTypeErrors({ path: `${SERVER_DB}/${file}`, text }), [], file)
  }
})

test('_shared/db/ of a module or an app is no longer exempt', () => {
  for (const path of [
    `${DB}/_shared/db/global-db-env.ts`,
    `${DB}/_shared/db/d1-global-db.ts`,
    `${DB}/_shared/db/x.ts`,
    'apps/api/src/_shared/db/x.ts',
  ]) {
    assert.equal(databaseTypeErrors({ path, text }).length, 1, path)
  }
})

test('the message names the neutral type in @workampo/server', () => {
  const [error] = databaseTypeErrors({ path: `${DB}/access/session/me/me.logic.ts`, text })

  assert.match(error, /@workampo\/server\/db\/global-db-env/)
  assert.doesNotMatch(error, /_shared\/db\//)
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

test('the other families of packages/server and a db/ elsewhere are not exempt', () => {
  for (const path of [
    'packages/server/src/http/_shared/request-origin.ts',
    'packages/server/src/crypto/db/x.ts',
    'packages/server/db/x.ts',
    'packages/server/test/x.ts',
    'packages/server/test/env.ts',
    'packages/server/src/test/env.d.ts',
    'packages/other/src/db/x.ts',
    `modules/_core/${SERVER_DB}/x.ts`,
  ]) {
    assert.equal(databaseTypeErrors({ path, text }).length, 1, path)
  }
})

test("a module's db integration tests are fine; its other db files and other tests are not", () => {
  for (const path of [
    'modules/_core/src/server/db/core-prefix.int.test.ts',
    'modules/_core/src/server/db/d1-global-db.int.test.ts',
  ]) {
    assert.deepEqual(databaseTypeErrors({ path, text }), [], path)
  }
  for (const path of [
    'modules/_core/src/server/db/schema/x.ts',
    'modules/_core/src/server/db/x.test.ts',
    'modules/_core/src/server/db/x.ts',
    'modules/_core/src/server/db/schema/x.int.test.ts',
    `${DB}/access/x.int.test.ts`,
    'apps/api/src/db/x.int.test.ts',
  ]) {
    assert.equal(databaseTypeErrors({ path, text }).length, 1, path)
  }
})

test('exemptions are anchored and files that are not code are ignored', () => {
  for (const path of [
    'modules/_core/src/server/db/user.d1.repo.ts',
    `${DB}/_shared/rate-limit/x.ts`,
    'apps/api/worker-configuration.d.ts',
    'packages/server/test/env.d.ts',
    'packages/ui/README.md',
    `${SERVER_DB}/README.md`,
  ]) {
    assert.deepEqual(databaseTypeErrors({ path, text }), [], path)
  }
})

test('_shared/db/ is no longer exempt from the database binding rule', () => {
  for (const path of [
    'modules/_core/src/server/use-cases/_shared/db/d1-global-db.ts',
    'apps/api/src/_shared/db/x.ts',
  ]) {
    assert.equal(
      databaseBindingErrors({ path, text: 'env.DB_GLOBAL.prepare(sql)' }).length,
      1,
      path,
    )
    assert.equal(databaseBindingErrors({ path, text: 'db.batch([a])' }).length, 1, path)
  }
})

test('the database binding rule covers the other families of packages/server', () => {
  for (const path of ['packages/server/src/http/x.ts', 'packages/server/src/crypto/db/x.ts']) {
    assert.equal(
      databaseBindingErrors({ path, text: 'env.DB_SHARD_1.prepare(sql)' }).length,
      1,
      path,
    )
    assert.equal(databaseBindingErrors({ path, text: 'db.batch([a])' }).length, 1, path)
  }
})

test('the D1 clients of packages/server/src/db/, tests and paths outside src/ are not flagged', () => {
  for (const path of [
    `${SERVER_DB}/d1-shard-db.ts`,
    `${SERVER_DB}/d1-global-db.ts`,
    'packages/server/src/http/x.test.ts',
    'packages/server/db/x.ts',
  ]) {
    assert.deepEqual(databaseBindingErrors({ path, text: 'env.DB_SHARD_1.batch([a])' }), [], path)
  }
})
