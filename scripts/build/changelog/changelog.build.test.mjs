// What a production build of the web publishes of the changelog, on the built files. About ten seconds.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { hasNews } from './changelog.mjs'

const MARKETING = fileURLToPath(new URL('../../../apps/marketing', import.meta.url))
const PROD = { DEPLOY_ENVIRONMENT: 'prod' }
const LANGUAGES = ['ca', 'en', 'es']

// With only drafts, none of it. From the first published entry (the launch's) on, all of it, and never a draft.
test('@id:public-site-439-4 production publishes and links the changelog only with a published entry', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'changelog-build-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  await promisify(execFile)(
    process.execPath,
    [join(MARKETING, 'node_modules/astro/bin/astro.mjs'), 'build', '--outDir', dir],
    { cwd: MARKETING, env: { ...process.env, ...PROD } },
  )
  const published = hasNews(PROD)
  const files = (pattern) =>
    globSync(pattern, { cwd: dir })
      .map((file) => file.replaceAll('\\', '/'))
      .sort()
  const inEveryLanguage = (file) => LANGUAGES.map((language) => `${language}/${file}`)
  const read = (file) => readFileSync(join(dir, file), 'utf8')

  assert.deepEqual(
    files('**/docs/changelog/*'),
    published
      ? inEveryLanguage('docs/changelog').flatMap((page) => [
          `${page}/index.html`,
          `${page}/rss.xml`,
        ])
      : [],
  )
  // The landing and the help of each language, there whatever is published.
  for (const page of [...inEveryLanguage('index.html'), ...inEveryLanguage('docs/index.html')])
    assert.equal(read(page).includes('/docs/changelog'), published, page)
  if (!published)
    for (const file of files('**/*.{html,xml}'))
      assert.ok(!read(file).includes('docs/changelog'), file)
  for (const file of files('**/*.{html,xml}'))
    assert.ok(!read(file).includes('2026-12-29-example'), file)
})
