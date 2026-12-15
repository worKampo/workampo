import assert from 'node:assert/strict'
import { test } from 'node:test'
import { carriesPrMore, PR_MORE } from './parts.mjs'

test('the label is pr:more', () => {
  assert.equal(PR_MORE, 'pr:more')
})

test('reads pr:more from label objects and from plain names', () => {
  assert.ok(carriesPrMore([{ name: 'size:L' }, { name: 'pr:more' }]))
  assert.ok(carriesPrMore(['size:L', 'pr:more']))
})

test('no pr:more, no labels or a malformed list is not pr:more', () => {
  assert.ok(!carriesPrMore([{ name: 'size:L' }, 'size:M']))
  assert.ok(!carriesPrMore([]))
  assert.ok(!carriesPrMore(undefined))
  assert.ok(!carriesPrMore(null))
  assert.ok(!carriesPrMore('pr:more'))
  assert.ok(!carriesPrMore([null, {}, { name: 'pr:more-later' }, { name: 'PR:MORE' }]))
})
