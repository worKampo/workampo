// Whether a build has news to show (ADR-0086). An entry with `draft: true` is seen in local and in staging, never in
// production: with nothing published there, neither the page, nor its feed, nor any link to them is built.
import { globSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDraft, showsDrafts } from '../drafts/drafts.mjs'

const ENTRIES = fileURLToPath(
  new URL('../../../apps/marketing/src/content/changelog', import.meta.url),
)

export function hasNews(env, dir = ENTRIES) {
  const isShown = showsDrafts(env) ? () => true : (file) => !isDraft(join(dir, file))

  return globSync('**/*.md', { cwd: dir }).some(isShown)
}
