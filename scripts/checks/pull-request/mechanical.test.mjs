import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LABEL, mechanicalResult } from './mechanical.mjs'

test('a PR without the mechanical label is not verified', () => {
  const verify = () => assert.fail('the verifier ran')

  assert.deepEqual(mechanicalResult({ labels: ['type:chore'], verify }), {})
})

test('a mechanical PR passes while the verifier passes, and fails with its findings when not', () => {
  const pass = mechanicalResult({ labels: [LABEL], verify: () => ({ ok: true, output: 'ok' }) })
  const fail = mechanicalResult({
    labels: [LABEL],
    verify: () => ({ ok: false, output: 'Not a mechanical move\n  a.ts: line 2 differs\n' }),
  })

  assert.deepEqual(pass, {})
  assert.equal(fail.errors.length, 3)
  assert.match(fail.errors[0], /labelled mechanical but the verifier/)
  assert.equal(fail.errors[2], '  a.ts: line 2 differs')
})
