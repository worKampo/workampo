import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { APP_NAME } from '../../../packages/i18n/src/index.ts'

const ROOT = new URL('../../../', import.meta.url)

// Ticket 238: the name changes in one place, packages/i18n.
test('no locale text nor index.html writes the app name by hand', () => {
  const files = [
    'apps/web/index.html',
    'apps/bo/index.html',
    ...globSync('modules/*/src/i18n/locales/**/*.json', { cwd: ROOT }),
  ]

  const named = files.filter((file) =>
    readFileSync(new URL(file, ROOT), 'utf8').toLowerCase().includes(APP_NAME.toLowerCase()),
  )

  assert.ok(files.length > 1)
  assert.deepEqual(named, [])
})

// Ticket 673: in the web and its help too. Addresses, emails and package names do not count.
const BY_HAND = new RegExp(`(?<![\\w@./])${APP_NAME}(?!\\.\\w)`, 'i')

test('a name by hand is told from an address', () => {
  for (const text of [`En ${APP_NAME}, …`, `(${APP_NAME})`, APP_NAME.toUpperCase(), `${APP_NAME}.`])
    assert.match(text, BY_HAND)
  const domain = `${APP_NAME.toLowerCase()}.example`
  for (const text of [`hola@${domain}`, `https://${domain}/`, `app.${domain}`, domain])
    assert.doesNotMatch(text, BY_HAND)
  assert.doesNotMatch(`@${APP_NAME.toLowerCase()}/i18n`, BY_HAND)
})

test('no content nor page of the web writes the app name by hand: {{appName}} or APP_NAME', () => {
  const files = [
    'apps/marketing/astro.config.mjs',
    ...globSync('apps/marketing/src/**/*.{astro,md,mdx,ts,css}', { cwd: ROOT }),
  ]

  const named = files.filter((file) => BY_HAND.test(readFileSync(new URL(file, ROOT), 'utf8')))

  assert.ok(files.some((file) => file.endsWith('.md')))
  assert.deepEqual(named, [])
})
