import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { publishedLegal } from './legal.mjs'

const PROD = { DEPLOY_ENVIRONMENT: 'prod' }
const STG = { DEPLOY_ENVIRONMENT: 'stg' }

function folder(t, texts) {
  const dir = mkdtempSync(join(tmpdir(), 'legal-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const [text, languages] of Object.entries(texts)) {
    mkdirSync(join(dir, text))
    for (const [language, draft] of Object.entries(languages))
      writeFileSync(join(dir, text, `${language}.md`), `---\ntitle: T\ndraft: ${draft}\n---\n`)
  }

  return dir
}

test('@id:public-site-672-4 with only drafts, production publishes none and the rest all', (t) => {
  const dir = folder(t, { terms: { es: true, en: true }, privacy: { es: true, en: true } })

  assert.deepEqual(publishedLegal(PROD, dir), [])
  assert.deepEqual(publishedLegal(STG, dir), ['privacy', 'terms'])
  assert.deepEqual(publishedLegal({}, dir), ['privacy', 'terms'])
})

test('each text is published on its own, and only when it is in every language', (t) => {
  const dir = folder(t, {
    terms: { es: true, en: true },
    privacy: { es: false, en: false },
    cookies: { es: false, en: true },
  })

  assert.deepEqual(publishedLegal(PROD, dir), ['privacy'])
})
