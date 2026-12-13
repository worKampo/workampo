import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inlineIconErrors } from './file-rules.mjs'

test('an <svg> lives only in an icons file, the logo or a test helper', () => {
  const text = 'export function A() {\n  return <svg viewBox="0 0 1 1" />\n}\n'
  const errors = inlineIconErrors({ path: 'packages/ui/src/feedback/toast.tsx', text })
  assert.equal(errors.length, 1)
  assert.ok(errors[0].startsWith('packages/ui/src/feedback/toast.tsx'))
  assert.equal(inlineIconErrors({ path: 'modules/_core/src/app/web/menu.tsx', text }).length, 1)
  for (const path of [
    'packages/ui/src/feedback/feedback-icons.tsx',
    'packages/ui/src/overlays/menu/item/menu-icon.tsx',
    'packages/ui/src/brand/logo-mark.tsx',
    'packages/ui/src/layout/app-shell/test-support/shell.test-support.tsx',
    'packages/ui/src/feedback/toast.test.tsx',
    'scripts/x/x.tsx',
  ])
    assert.deepEqual(inlineIconErrors({ path, text }), [])
  assert.deepEqual(
    inlineIconErrors({ path: 'packages/ui/src/feedback/toast.tsx', text: 'const a = "<svgx>"' }),
    [],
  )
})
