// Whether a build has news to show (ADR-0086). An entry with `draft: true` is seen in local and in staging, never in
// production: with nothing published there, neither the page, nor its feed, nor any link to them is built.
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

const ENTRIES = fileURLToPath(
  new URL('../../../apps/marketing/src/content/changelog', import.meta.url),
)
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/

/** `DEPLOY_ENVIRONMENT` is set by the deploy (scripts/deploy/deploy.worker.mjs); a local build and the CI's have none. */
export function showsDrafts({ DEPLOY_ENVIRONMENT: environment }) {
  if (![undefined, 'stg', 'prod'].includes(environment))
    throw new Error(
      `Unknown DEPLOY_ENVIRONMENT ${JSON.stringify(environment)}: expected stg or prod`,
    )

  return environment !== 'prod'
}

export function hasNews(env, dir = ENTRIES) {
  const isShown = showsDrafts(env) ? () => true : (file) => !isDraft(join(dir, file))

  return globSync('**/*.md', { cwd: dir }).some(isShown)
}

function isDraft(file) {
  const [, frontmatter] = readFileSync(file, 'utf8').match(FRONTMATTER) ?? []
  if (frontmatter === undefined) throw new Error(`${file} has no frontmatter`)

  return parse(frontmatter)?.draft === true
}
