import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageClassErrors } from './conventions.web-rules.mjs'

// Note 632: a page's pieces moved to _shared/ or took a dot in their name (ADR-0106), and stay pieces.
test('a piece of a page carries no classes wherever it sits; what the whole web shares may', () => {
  const web = 'modules/_core/src/app/web'
  const text = '<form className="flex">'
  for (const piece of [
    'access/sign-in/code/code.code-form.tsx',
    'companies/creation/new-company/new-company.form.tsx',
    'companies/workspace/company-shell/_shared/about-menu.tsx',
    'companies/workspace/company-shell/_shared/company-switcher.tsx',
    'companies/workspace/structure/structure.empty-tree.tsx',
    'companies/workspace/structure/structure.move-dialog.tsx',
  ])
    assert.equal(pageClassErrors({ path: `${web}/${piece}`, text }).length, 1, piece)
  assert.deepEqual(pageClassErrors({ path: `${web}/_shared/layout/_shared/row.tsx`, text }), [])
})
