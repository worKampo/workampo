import assert from 'node:assert/strict'
import { test } from 'node:test'

/**
 * Ticket 450: a test written before its code, the way `it.fails` is in Vitest (node:test has no such mark here):
 * it passes while its body fails, and fails once the body passes. When the code lands it becomes a plain `test`.
 */
export function itFails(name, body) {
  test(name, async () => {
    let failure = null
    try {
      await body()
    } catch (error) {
      failure = error
    }
    assert.ok(failure, 'this test now passes: turn itFails into test')
  })
}
