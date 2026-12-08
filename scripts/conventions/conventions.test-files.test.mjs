import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conventionErrors } from './conventions.mjs'
import * as rules from './file-rules.mjs'

const lines = (count) => Array.from({ length: count }, (_, i) => `const a${i} = ${i}`).join('\n')

const KINDS = [
  'a.test.ts',
  'a.test.tsx',
  'a.test.mjs',
  'a.int.test.ts',
  'a.e2e.ts',
  'a.contract.ts',
]
const ROOTS = ['apps/web/src', 'modules/_core/src', 'packages/ui/src', 'scripts/work']

for (const kind of KINDS) {
  test(`a ${kind} file has at most 400 lines`, () => {
    const path = `modules/_core/src/${kind}`
    // T2 of #296: flips in T15 (replace assert.throws with its body)
    assert.throws(() => {
      assert.deepEqual(rules.testFileLengthErrors({ path, text: lines(400) }), [])
      const errors = rules.testFileLengthErrors({ path, text: lines(401) })
      assert.equal(errors.length, 1)
      assert.ok(errors[0].startsWith(path))
      assert.match(errors[0], /401 lines, more than 400; split it by scenario/)
    })
  })
}

for (const root of ROOTS) {
  test(`a test file under ${root} is covered`, () => {
    const path = `${root}/a.test.ts`
    // T2 of #296: flips in T15 (replace assert.throws with its body)
    assert.throws(() => {
      assert.deepEqual(rules.testFileLengthErrors({ path, text: lines(400) }), [])
      const errors = rules.testFileLengthErrors({ path, text: lines(401) })
      assert.equal(errors.length, 1)
      assert.ok(errors[0].startsWith(path))
    })
  })
}

test('a final newline does not count', () => {
  const path = 'apps/web/e2e/acceptance/a.e2e.ts'
  // T2 of #296: flips in T15 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(rules.testFileLengthErrors({ path, text: `${lines(400)}\n` }), [])
    assert.equal(rules.testFileLengthErrors({ path, text: `${lines(401)}\n` }).length, 1)
  })
})

test('a code file that is not a test gets nothing from this rule', () => {
  const path = 'apps/web/src/a.ts'
  // T2 of #296: flips in T15 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(rules.testFileLengthErrors({ path, text: lines(500) }), [])
  })
})

test('a test file outside apps, modules, packages and scripts gets nothing', () => {
  // T2 of #296: flips in T15 (replace assert.throws with its body)
  assert.throws(() => {
    assert.deepEqual(rules.testFileLengthErrors({ path: 'e2e/x.e2e.ts', text: lines(500) }), [])
    assert.deepEqual(rules.testFileLengthErrors({ path: 'docs/x.test.mjs', text: lines(500) }), [])
  })
})

test('the whole run reports a test file of 401 lines', () => {
  const path = 'scripts/work/a.test.mjs'
  const errors = conventionErrors({
    files: [path],
    read: () => lines(401),
    domains: ['access'],
  })

  // T2 of #296: flips in T15 (replace assert.throws with its body)
  assert.throws(() => {
    const own = errors.filter((error) => error.startsWith(path))
    assert.equal(own.length, 1)
    assert.match(own[0], /401 lines, more than 400; split it by scenario/)
  })
})
