import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { assembleWebDist } from './web-dist.mjs'

function folders(t, { web, marketing }) {
  const root = mkdtempSync(join(tmpdir(), 'web-dist-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [folder, files] of Object.entries({ web, marketing }))
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, folder, path)), { recursive: true })
      writeFileSync(join(root, folder, path), text)
    }

  return { web: join(root, 'web'), marketing: join(root, 'marketing') }
}

const SPA = { 'index.html': 'shell', 'assets/app.js': 'app' }

test('the shell serves the app and the 404, and the landing goes beside it', (t) => {
  const { web, marketing } = folders(t, {
    web: SPA,
    marketing: { 'es/index.html': 'landing', 'landing/a.css': 'css' },
  })

  assembleWebDist(web, marketing)

  assert.deepEqual(readdirSync(web).sort(), ['404.html', 'assets', 'es', 'landing', 'spa.html'])
  assert.equal(readFileSync(join(web, 'spa.html'), 'utf8'), 'shell')
  assert.equal(readFileSync(join(web, '404.html'), 'utf8'), 'shell')
  assert.equal(readFileSync(join(web, 'es/index.html'), 'utf8'), 'landing')
})

test('a file of the landing never replaces one of the app', (t) => {
  const { web, marketing } = folders(t, { web: SPA, marketing: { 'assets/app.js': 'other' } })

  assert.throws(() => assembleWebDist(web, marketing), /assets.app\.js/)
  assert.equal(readFileSync(join(web, 'assets/app.js'), 'utf8'), 'app')
})
