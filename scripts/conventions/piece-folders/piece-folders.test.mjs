import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pieceFolderErrors } from './piece-folders.mjs'

const UI = 'packages/ui/src/forms'
const check = (files, pending = []) => pieceFolderErrors(files, { pending })

test('the decision example passes: piece folders, _shared/ and the family entry', () => {
  const files = [
    `${UI}/forms.ts`,
    `${UI}/forms-icons.tsx`,
    `${UI}/editing/_shared/self-saving.tsx`,
    `${UI}/editing/_shared/planned.test-support.ts`,
    `${UI}/editing/auto-field/auto-field.tsx`,
    `${UI}/editing/auto-field/auto-field.guard.ts`,
    `${UI}/editing/auto-field/auto-field.test.tsx`,
    `${UI}/editing/auto-field/auto-field.buttons.test.tsx`,
    `${UI}/editing/auto-pick/auto-pick.tsx`,
    `${UI}/editing/auto-pick/auto-pick.test.tsx`,
    `${UI}/editing/auto-pick/auto-checks/auto-checks.tsx`,
    `${UI}/editing/auto-pick/auto-checks/auto-checks.test.tsx`,
  ]

  assert.deepEqual(check(files), [])
})

test('rule 1: a piece in a group folder gets its folder; a loose part goes to a piece or _shared/', () => {
  const errors = check([
    `${UI}/editing/save-bar.tsx`,
    `${UI}/editing/save-bar.test.tsx`,
    `${UI}/editing/self-saving.tsx`,
  ])

  assert.equal(errors.length, 3)
  assert.match(
    errors[0],
    /save-bar\.tsx: 2 files of the piece "save-bar": give them their folder save-bar\//,
  )
  assert.match(errors[2], /self-saving\.tsx: inside editing\/ every file starts with "editing\."/)
})

test('rule 1: beside piece folders a group folder holds only its entry, not parts of its name', () => {
  const pieces = [`${UI}/editing/save-bar/save-bar.tsx`, `${UI}/editing/save-bar/save-bar.test.tsx`]
  const entry = check([...pieces, `${UI}/editing/editing.ts`, `${UI}/editing/editing-icons.tsx`])
  const parts = check([...pieces, `${UI}/editing/editing.helper.ts`])

  assert.deepEqual(entry, [])
  assert.equal(parts.length, 1)
  assert.match(
    parts[0],
    /editing\.helper\.ts: a group folder holds only piece folders, _shared\/ and its entry/,
  )
})

test('rule 3: no folder for a single file, none named -parts; _shared/ and a domain may hold one', () => {
  const errors = check([
    `${UI}/editing/test-support/planned.ts`,
    `${UI}/editing/auto-field-parts/auto-field-parts.guard.ts`,
    `${UI}/editing/auto-field-parts/auto-field-parts.slot.tsx`,
    `${UI}/editing/_shared/editing.ts`,
    'modules/_core/src/domain/access/errors.ts',
  ])

  assert.deepEqual(errors, [
    `${UI}/editing/test-support/: a folder for a single file; the file goes into the folder that uses it`,
    `${UI}/editing/test-support/planned.ts: inside test-support/ every file starts with "test-support."; move it to the folder of its piece, or to _shared/`,
    `${UI}/editing/auto-field-parts/: no -parts folders; its files go into their piece's folder`,
  ])
  assert.ok(!errors.some((error) => error.includes('/domain/access/')))
})

test('rule 3: a use case of app/use-cases may hold one file when it mirrors server/use-cases', () => {
  const app = 'modules/_core/src/app/use-cases/companies/units/list-units/list-units.hook.ts'
  const api = 'modules/_core/src/server/use-cases/companies/units/list-units/list-units.route.ts'
  const logic = api.replace('.route.ts', '.logic.ts')

  assert.deepEqual(check([app, api, logic]), [])
  assert.ok(
    check([app]).some((error) => error.includes('/list-units/: a folder for a single file')),
  )
})

test('rule 4: inside a piece folder every file starts with its name', () => {
  const errors = check([
    'packages/ui/src/overlays/drawer/drawer.tsx',
    'packages/ui/src/overlays/drawer/drawer.closing.test.tsx',
    'packages/ui/src/overlays/drawer/head.tsx',
  ])

  assert.deepEqual(errors, [
    'packages/ui/src/overlays/drawer/head.tsx: inside drawer/ every file starts with "drawer."; move it to the folder of its piece, or to _shared/',
  ])
})

test('rule 5: a folder of more than 12 code files is split; css, json and roots do not count', () => {
  const piece = (count) =>
    Array.from({ length: count }, (_, i) => `packages/ui/src/data/table/table.p${i}.test.tsx`)
  const root = Array.from({ length: 14 }, (_, i) => `modules/_core/e2e/acceptance/web/s${i}.e2e.ts`)

  assert.deepEqual(check([...piece(12), 'packages/ui/src/data/table/table.css']), [])
  assert.match(
    check(piece(13))[0],
    /^packages\/ui\/src\/data\/table\/: 13 code files with its tests, more than 12/,
  )
  assert.deepEqual(check(root), [])
})

test('scripts/ and the e2e: a lone command or scenario sits loose; two files of one stem do not', () => {
  const files = [
    'scripts/checks/knip.mjs',
    'scripts/checks/quiet-check.mjs',
    'scripts/checks/quiet-check.test.mjs',
    'modules/_core/e2e/acceptance/web/language.e2e.ts',
    'modules/_core/e2e/acceptance/web/units.e2e.ts',
    'modules/_core/e2e/acceptance/web/units.move.e2e.ts',
  ]

  assert.deepEqual(
    check(files).map((error) => error.split(':')[0]),
    [
      'scripts/checks/quiet-check.mjs',
      'scripts/checks/quiet-check.test.mjs',
      'modules/_core/e2e/acceptance/web/units.e2e.ts',
      'modules/_core/e2e/acceptance/web/units.move.e2e.ts',
    ],
  )
})

test('folders a tool or another rule names are left to that rule', () => {
  const files = [
    'modules/_core/src/server/use-cases/companies/_repo/units.d1.repo.ts',
    'modules/_core/src/server/use-cases/companies/_repo/units.d1.repo.test.ts',
    'modules/_core/src/server/db/schema/global.d1.ts',
    'modules/_core/src/server/db/schema/shard.d1.ts',
  ]
  const elsewhere = check([
    `${UI}/schema/input.tsx`,
    `${UI}/schema/input.test.tsx`,
    'scripts/work/_api/call.mjs',
    'scripts/work/_api/call.test.mjs',
  ])

  assert.deepEqual(check(files), [])
  assert.deepEqual(elsewhere.toSorted(), [
    `${UI}/schema/input.test.tsx: 2 files of the piece "input": give them their folder input/`,
    `${UI}/schema/input.tsx: 2 files of the piece "input": give them their folder input/`,
    'scripts/work/_api/call.mjs: 2 files of the piece "call": give them their folder call/',
    'scripts/work/_api/call.test.mjs: 2 files of the piece "call": give them their folder call/',
  ])
})

test('a piece in the _shared/ of a domain root still has its folder', () => {
  const errors = check(['apps/api/src/_shared/foo.ts', 'apps/api/src/_shared/foo.test.ts'])

  assert.deepEqual(errors.toSorted(), [
    'apps/api/src/_shared/foo.test.ts: 2 files of the piece "foo": give them their folder foo/',
    'apps/api/src/_shared/foo.ts: 2 files of the piece "foo": give them their folder foo/',
  ])
})

test('a pending zone hides its errors and must leave the list once it passes', () => {
  const bad = [`${UI}/editing/self-saving.tsx`]

  assert.deepEqual(check(bad, ['packages/ui/src']), [])
  assert.deepEqual(
    check([`${UI}/forms.ts`, `${UI}/forms-icons.tsx`], ['packages/ui/src', 'scripts']),
    ['packages/ui/src/: passes the piece folder rules; remove it from piece-folders.pending.json'],
  )
})
