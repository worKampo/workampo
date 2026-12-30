// What is seen of the web's content with `draft: true`: all of it in local and in staging, none in production.
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/

/** `DEPLOY_ENVIRONMENT` is set by the deploy (scripts/deploy/deploy.worker.mjs); a local build and the CI's have none. */
export function showsDrafts({ DEPLOY_ENVIRONMENT: environment }) {
  if (![undefined, 'stg', 'prod'].includes(environment))
    throw new Error(
      `Unknown DEPLOY_ENVIRONMENT ${JSON.stringify(environment)}: expected stg or prod`,
    )

  return environment !== 'prod'
}

export function isDraft(file) {
  const [, frontmatter] = readFileSync(file, 'utf8').match(FRONTMATTER) ?? []
  if (frontmatter === undefined) throw new Error(`${file} has no frontmatter`)

  return parse(frontmatter)?.draft === true
}
