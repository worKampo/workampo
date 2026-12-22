import assert from 'node:assert/strict'
import { test } from 'node:test'
import { srcLayoutErrors } from './structure-rules.mjs'

const DOMAINS = ['access']

test('packages/server/src/ holds families, as packages/ui does', () => {
  const families = [
    'packages/server/src/http/_shared/request-origin.ts',
    'packages/server/src/http/_shared/cloudflare-request-origin.ts',
    'packages/server/src/db/_shared/d1-global-db.ts',
    'packages/server/src/db/d1-shard-db/d1-shard-db.ts',
    'packages/server/src/db/_shared/global-db-env.ts',
    'packages/server/src/db/_shared/unique-violation-error.ts',
    'packages/server/src/crypto/_shared/random-token.ts',
    'packages/server/src/crypto/uuid/uuid.ts',
    'packages/server/src/crypto/uuid/uuid.test.ts',
  ]

  assert.deepEqual(srcLayoutErrors({ files: families, domains: DOMAINS }), [])
})

test('only packages/server gets the families layout; other packages keep domains', () => {
  assert.equal(
    srcLayoutErrors({ files: ['packages/servers/src/http/x.ts'], domains: DOMAINS }).length,
    1,
  )
  assert.equal(
    srcLayoutErrors({ files: ['packages/db/src/crypto/x.ts'], domains: DOMAINS }).length,
    1,
  )
})
