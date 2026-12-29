import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { hasNews, showsDrafts } from './changelog.mjs'

const PROD = { DEPLOY_ENVIRONMENT: 'prod' }
const STG = { DEPLOY_ENVIRONMENT: 'stg' }

function folder(t, entries) {
  const dir = mkdtempSync(join(tmpdir(), 'changelog-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const name of Object.keys(entries)) mkdirSync(join(dir, name))
  for (const [name, frontmatter] of Object.entries(entries))
    writeFileSync(join(dir, name, 'es.md'), `---\n${frontmatter}\n---\n\ndraft: true\n`)

  return dir
}

test('@id:public-site-439-4 with only drafts there is news everywhere but in production', (t) => {
  const dir = folder(t, { '2026-12-29-one': 'title: One\ndraft: true' })

  assert.equal(hasNews(PROD, dir), false)
  assert.equal(hasNews(STG, dir), true)
  assert.equal(hasNews({}, dir), true)
})

test('one published entry is news in production, whatever drafts are beside it', (t) => {
  const dir = folder(t, {
    '2026-12-29-one': 'title: One\ndraft: true',
    // The words «draft: true» of its text are not its frontmatter.
    '2027-01-15-two': 'title: Two',
  })

  assert.equal(hasNews(PROD, dir), true)
})

test('with no entries there is no news anywhere', (t) => {
  const dir = folder(t, {})

  for (const env of [PROD, STG, {}]) assert.equal(hasNews(env, dir), false)
})

test('an environment with another name stops the build: it could be production', () => {
  for (const name of ['production', 'PROD', ''])
    assert.throws(() => showsDrafts({ DEPLOY_ENVIRONMENT: name }), /DEPLOY_ENVIRONMENT/)
})
