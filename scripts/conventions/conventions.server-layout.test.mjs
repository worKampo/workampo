import assert from 'node:assert/strict'
import { test } from 'node:test'
import { srcLayoutErrors } from './structure-rules.mjs'

const DOMAINS = ['access']

test('packages/server/src/ holds families, as packages/ui does', () => {
  const families = [
    'packages/server/src/http/request-origin.ts',
    'packages/server/src/http/cloudflare-request-origin.ts',
    'packages/server/src/http/page-query.ts',
    'packages/server/src/http/page-query.test.ts',
    'packages/server/src/db/d1-global-db.ts',
    'packages/server/src/db/d1-shard-db.ts',
    'packages/server/src/db/global-db-env.ts',
    'packages/server/src/db/unique-violation-error.ts',
    'packages/server/src/crypto/random-token.ts',
    'packages/server/src/crypto/uuid.ts',
    'packages/server/src/crypto/uuid.test.ts',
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
