import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selfSavingErrors } from './conventions.web-rules.mjs'

const web = 'modules/_core/src/app/web'
const screen = `${web}/companies/workspace/structure/drawer/_shared/unit-general.tsx`
const errorsOf = (text, path = screen) => selfSavingErrors({ path, text })

test('a screen that takes a self-saving control from the design system fails', () => {
  for (const name of ['AutoField', 'AutoSelect', 'AutoDate', 'AutoChecks'])
    assert.equal(errorsOf(`import { Field, ${name} } from '@workampo/ui/forms'`).length, 1, name)
  assert.equal(errorsOf("import { AutoAvatar } from '@workampo/ui/content'").length, 1)
  assert.equal(errorsOf("import {\n  AutoField as Field,\n} from '@workampo/ui/forms'").length, 1)
  const all = "import * as Forms from '@workampo/ui/forms'\n"
  assert.equal(errorsOf(`${all}const a = <Forms.AutoField />`).length, 1)
  for (const path of [`${web}/_shared/layout/x.tsx`, 'modules/ganado/src/app/web/a.tsx'])
    assert.equal(errorsOf("import { AutoField } from '@workampo/ui/forms'", path).length, 1, path)
})

test('its common piece, the tests and what does not save pass', () => {
  const text = "import { AutoField } from '@workampo/ui/forms'"
  const piece = `${web}/companies/workspace/_shared/saved-field/saved-field.tsx`
  assert.deepEqual(errorsOf(text, piece), [])
  assert.deepEqual(errorsOf(text, screen.replace('.tsx', '.test.tsx')), [])
  assert.deepEqual(errorsOf(text, 'packages/ui/src/forms/forms.ts'), [])
  assert.deepEqual(errorsOf("import { DataField } from '@workampo/ui/forms'"), [])
  const all = "import * as Forms from '@workampo/ui/forms'\n"
  assert.deepEqual(errorsOf(`${all}const a = <Forms.DataField />`), [])
  assert.deepEqual(errorsOf(`${all}type A = Forms.AutoFieldResult`), [])
  assert.deepEqual(errorsOf("import type { AutoFieldResult } from '@workampo/ui/forms'"), [])
})
