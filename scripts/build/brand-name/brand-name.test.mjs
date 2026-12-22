import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { APP_NAME } from '../../../packages/i18n/src/index.ts'

const ROOT = new URL('../../../', import.meta.url)

// Ticket 238: the name changes in one place, packages/i18n.
test('no locale text nor index.html writes the app name by hand', () => {
  const files = [
    'apps/web/index.html',
    ...globSync('modules/*/src/i18n/locales/**/*.json', { cwd: ROOT }),
  ]

  const named = files.filter((file) =>
    readFileSync(new URL(file, ROOT), 'utf8').toLowerCase().includes(APP_NAME.toLowerCase()),
  )

  assert.ok(files.length > 1)
  assert.deepEqual(named, [])
})
