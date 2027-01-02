import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { APP_FILES, appFiles } from './app-files.mjs'

test('every shared file the page of the backoffice names is put beside it', () => {
  const page = readFileSync(new URL('../../../apps/bo/index.html', import.meta.url), 'utf8')
  const named = [...page.matchAll(/vite-ignore[^>]*(?:href|src)="\/([^"]+)"/g)].map(([, it]) => it)
  const emitted = []
  appFiles().generateBundle.call({ emitFile: (file) => emitted.push(file) })

  assert.deepEqual(named.sort(), [...APP_FILES].sort())
  assert.deepEqual(emitted.map((file) => file.fileName).sort(), [...APP_FILES].sort())
  assert.ok(emitted.every((file) => file.source.length > 0))
})

// The deploy and the CI ask turbo which packages a change reaches, and it only knows what package.json names.
test('the backoffice depends on the app, so a change of a shared file publishes it too', () => {
  const bo = JSON.parse(
    readFileSync(new URL('../../../apps/bo/package.json', import.meta.url), 'utf8'),
  )

  assert.equal(bo.devDependencies['@workampo/web'], 'workspace:*')
})
