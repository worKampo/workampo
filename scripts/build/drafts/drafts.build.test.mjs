// What a production build of the web publishes of the changelog and of the legal texts, on the built files, with one
// build for both. About ten seconds.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { hasNews } from '../changelog/changelog.mjs'
import { publishedLegal } from '../legal/legal.mjs'

const MARKETING = fileURLToPath(new URL('../../../apps/marketing', import.meta.url))
const PROD = { DEPLOY_ENVIRONMENT: 'prod' }
const LANGUAGES = ['ca', 'en', 'es']

let dir
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'drafts-build-'))
  await promisify(execFile)(
    process.execPath,
    [join(MARKETING, 'node_modules/astro/bin/astro.mjs'), 'build', '--outDir', dir],
    { cwd: MARKETING, env: { ...process.env, ...PROD } },
  )
})
after(() => rmSync(dir, { recursive: true, force: true }))

const files = (pattern) =>
  globSync(pattern, { cwd: dir })
    .map((file) => file.replaceAll('\\', '/'))
    .sort()
const inEveryLanguage = (file) => LANGUAGES.map((language) => `${language}/${file}`)
const read = (file) => readFileSync(join(dir, file), 'utf8')
// The landing and the help of each language, there whatever is published.
const HOMES = [...inEveryLanguage('index.html'), ...inEveryLanguage('docs/index.html')]

// With only drafts, none of it. From the first published entry (the launch's) on, all of it, and never a draft.
test('@id:public-site-439-4 production publishes and links the changelog only with a published entry', () => {
  const published = hasNews(PROD)

  assert.deepEqual(
    files('**/docs/changelog/*'),
    published
      ? inEveryLanguage('docs/changelog').flatMap((page) => [
          `${page}/index.html`,
          `${page}/rss.xml`,
        ])
      : [],
  )
  for (const page of HOMES) assert.equal(read(page).includes('/docs/changelog'), published, page)
  if (!published)
    for (const file of files('**/*.{html,xml}'))
      assert.ok(!read(file).includes('docs/changelog'), file)
  for (const file of files('**/*.{html,xml}'))
    assert.ok(!read(file).includes('2026-12-29-example'), file)
})

// Each text on its own: its page, its place in the sitemap and its links, or nothing of it anywhere.
test('@id:public-site-672-4 production publishes and links each legal text only once it is not a draft', () => {
  const published = publishedLegal(PROD)
  const linked = (file) =>
    [...new Set([...read(file).matchAll(/\/legal\/([\w-]+)/g)].map(([, text]) => text))].sort()

  assert.deepEqual(
    files('**/legal/**/*.html'),
    published.flatMap((text) => inEveryLanguage(`legal/${text}/index.html`)).sort(),
  )
  for (const page of [...HOMES, 'sitemap.xml']) assert.deepEqual(linked(page), published, page)
  for (const file of files('**/*.{html,xml}'))
    assert.deepEqual(
      linked(file).filter((text) => !published.includes(text)),
      [],
      file,
    )
})
