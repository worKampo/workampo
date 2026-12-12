import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rawEnvErrors } from './api-rules.mjs'
import { srcLayoutErrors } from './structure-rules.mjs'

const DOMAINS = ['access']

// Ticket 393: expected failures until the rules learn the new paths; remove each `todo` when its rule changes.
const AFTER_393 = { todo: 'ticket 393: the rule changes in T2/T5/T8' }

test('a new root gatherer env.ts of the use cases is accepted, with its test', AFTER_393, () => {
  const files = [
    'modules/_core/src/server/use-cases/env.ts',
    'modules/_core/src/server/use-cases/env.test.ts',
  ]

  assert.deepEqual(srcLayoutErrors({ files, domains: DOMAINS }), [])
})

test('the root of packages/protocol/src/ is accepted: a one-purpose package', AFTER_393, () => {
  const files = [
    'packages/protocol/src/api-errors.ts',
    'packages/protocol/src/client-version.ts',
    'packages/protocol/src/client-version.test.ts',
  ]

  assert.deepEqual(srcLayoutErrors({ files, domains: DOMAINS }), [])
})

test('c.env is reported in packages/server/src/, as in the API it serves', AFTER_393, () => {
  const path = 'packages/server/src/http/api-behaviour.ts'

  assert.equal(rawEnvErrors({ path, text: 'if (c.env.RATE_LIMIT_WINDOW_SECONDS)' }).length, 1)
})

test('the raw env readers of packages/server and the API entry are not reported', () => {
  for (const path of [
    'packages/server/src/env/env.ts',
    'packages/server/src/http/client-version/app-version-header.ts',
    'apps/api/src/index.ts',
  ]) {
    assert.deepEqual(rawEnvErrors({ path, text: 'c.env.APP_VERSION' }), [], path)
  }
})

test('packages/server/src/testing/ counts as test for the raw env rule', () => {
  const path = 'packages/server/src/testing/api-requests.ts'

  assert.deepEqual(rawEnvErrors({ path, text: 'c.env.APP_VERSION' }), [])
})
