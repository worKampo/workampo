// What CI asks of a pull request: `pnpm check:pr`.
// Env: BASE_SHA, HEAD_SHA, HEAD_REF, PR_BODY, PR_AUTHOR (Renovate exemption), GH_TOKEN, GH_REPO.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import * as migrations from '../migrations/migrations.mjs'
import { createContext } from './pr.context.mjs'
import { author, emails, ticket } from './pr.rules.mjs'

const CHECKS = [ticket, author, emails, migrations]
const REQUIRED_ENV = ['BASE_SHA', 'HEAD_SHA', 'HEAD_REF', 'GH_REPO']

/** How many checks fail: each gives its errors as texts. */
export function runChecks(checks, { ctx, log = console.log }) {
  let failed = 0
  for (const { name, check } of checks) {
    let errors
    try {
      errors = check(ctx)
    } catch (error) {
      errors = [error.message]
    }
    if (errors.length) failed++
    log(`${errors.length ? 'FAIL' : 'PASS'} ${name}`)
    for (const error of errors) log(`  - ${error}`)
  }
  return failed
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key])
  if (missing.length) {
    console.error(`Missing environment: ${missing.join(', ')}`)
    process.exit(1)
  }
  const project = parse(readFileSync(new URL('../../../project.yaml', import.meta.url), 'utf8'))
  const ctx = createContext({ env: process.env, commitEmail: project.github.commitEmail })
  const failed = runChecks(CHECKS, { ctx })
  if (failed) {
    console.error(`${failed} check(s) failed`)
    process.exit(1)
  }
}
