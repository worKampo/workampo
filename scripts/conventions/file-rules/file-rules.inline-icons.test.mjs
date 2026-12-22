import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inlineIconErrors } from './file-rules.mjs'

test('an <svg> lives only in an icons file, the logo or a test helper', () => {
  const text = 'export function A() {\n  return <svg viewBox="0 0 1 1" />\n}\n'
  const errors = inlineIconErrors({ path: 'packages/ui/src/feedback/toast/toast.tsx', text })
  assert.equal(errors.length, 1)
  assert.ok(errors[0].startsWith('packages/ui/src/feedback/toast/toast.tsx'))
  assert.equal(inlineIconErrors({ path: 'modules/_core/src/app/web/menu.tsx', text }).length, 1)
  for (const path of [
    'packages/ui/src/feedback/feedback-icons.tsx',
    'packages/ui/src/overlays/menu/item/_shared/menu-icon.tsx',
    'packages/ui/src/brand/logo-mark/logo-mark.tsx',
    'packages/ui/src/layout/app-shell/test-support/_shared/shell.test-support.tsx',
    'packages/ui/src/feedback/toast/toast.test.tsx',
    'scripts/x/x.tsx',
  ])
    assert.deepEqual(inlineIconErrors({ path, text }), [])
  assert.deepEqual(
    inlineIconErrors({
      path: 'packages/ui/src/feedback/toast/toast.tsx',
      text: 'const a = "<svgx>"',
    }),
    [],
  )
})

test('a comment or a text that names an <svg> is not one', () => {
  const path = 'packages/ui/src/feedback/toast/toast.tsx'
  for (const text of [
    '// The icon it receives is an <svg>.\nexport function A() {\n  return <p>a</p>\n}\n',
    '/* An <svg />\n   spans lines */\nexport const a = 1\n',
    'export function A() {\n  return <p>An <svg> is drawn elsewhere</p>\n}\n',
    'export function A() {\n  return <p>{/* <svg /> */}</p>\n}\n',
    'const a = "<svg>"\nconst b = `<svg />`\nconst c = "http://x" // <svg>\n',
  ])
    assert.deepEqual(inlineIconErrors({ path, text }), [], text)
  for (const text of [
    'export const A = () => (\n  <svg />\n)\n',
    'export function A() {\n  return <p><svg /></p>\n}\n',
    'export const A = ok && <svg viewBox="0 0 1 1" />\n',
    '// a comment\nexport const A = () => <svg>\n  <path />\n</svg>\n',
  ])
    assert.equal(inlineIconErrors({ path, text }).length, 1, text)
})
