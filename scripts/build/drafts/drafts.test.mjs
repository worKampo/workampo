import assert from 'node:assert/strict'
import { test } from 'node:test'
import { showsDrafts } from './drafts.mjs'

test('only production hides the drafts', () => {
  assert.equal(showsDrafts({ DEPLOY_ENVIRONMENT: 'prod' }), false)
  assert.equal(showsDrafts({ DEPLOY_ENVIRONMENT: 'stg' }), true)
  assert.equal(showsDrafts({}), true)
})

test('an environment with another name stops the build: it could be production', () => {
  for (const name of ['production', 'PROD', ''])
    assert.throws(() => showsDrafts({ DEPLOY_ENVIRONMENT: name }), /DEPLOY_ENVIRONMENT/)
})
