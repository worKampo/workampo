import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countedWorkspaces, listedTests } from './related-tests.mjs'

test('the tests are counted in the workspaces of the staged code, and not when the whole suite runs', () => {
  const code = 'modules/_core/src/domain/companies/errors.ts'
  assert.deepEqual(
    countedWorkspaces([code, 'modules/_core/src/i18n/a.json', 'packages/ui/src/button.tsx']),
    ['modules/_core', 'packages/ui'],
  )
  assert.deepEqual(countedWorkspaces([]), [])
  for (const shared of ['package.json', 'modules/_core/vitest.config.ts'])
    assert.deepEqual(countedWorkspaces([code, shared]), [], shared)
})

test('the list of Vitest is read with and without a project, each file once, past any other line', () => {
  assert.deepEqual(
    listedTests(
      '[core] src/a/a.test.tsx\r\n[core-api] src/b/b.int.test.ts\nsrc/c.test.ts\n[core] src/c.test.ts\nWarning: x\n',
    ),
    ['src/a/a.test.tsx', 'src/b/b.int.test.ts', 'src/c.test.ts'],
  )
})
