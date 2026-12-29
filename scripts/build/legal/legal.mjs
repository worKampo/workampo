// The legal texts a build publishes, each on its own: the app links only to these. One with `draft: true` is seen in
// local and in staging, never in production. The web itself decides the same in src/_shared/published-legal.ts.
import { globSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDraft, showsDrafts } from '../drafts/drafts.mjs'

const TEXTS = fileURLToPath(new URL('../../../apps/marketing/src/content/legal', import.meta.url))

export function publishedLegal(env, dir = TEXTS) {
  const drafts = showsDrafts(env)
  const files = globSync('*/*.md', { cwd: dir }).map((file) => file.replaceAll('\\', '/'))
  const texts = [...new Set(files.map((file) => file.split('/')[0]))].sort()

  // A draft in any language is not published yet.
  return texts.filter(
    (text) =>
      drafts ||
      files
        .filter((file) => file.startsWith(`${text}/`))
        .every((file) => !isDraft(join(dir, file))),
  )
}
