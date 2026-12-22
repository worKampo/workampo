// Traceability checks of a pull request (ADR-0092, ADR-0093): `pnpm check:pr`.
// Env: BASE_SHA, HEAD_SHA, HEAD_REF, PR_BODY, PR_TITLE (else read by PR_NUMBER), PR_NUMBER, PR_LABELS, PR_AUTHOR (Renovate exemption), GH_TOKEN, GH_REPO, optional VERIFICATION_FILE.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import * as acceptanceOrder from '../commits/acceptance-order/acceptance-order.mjs'
import * as author from '../commits/author/author.mjs'
import * as branch from '../commits/branch/branch.mjs'
import * as commits from '../commits/commits.mjs'
import * as duplication from '../content/duplication/duplication.mjs'
import * as emails from '../content/emails/emails.mjs'
import * as paidPlan from '../content/paid-plan/paid-plan.mjs'
import { createContext } from '../context/context.mjs'
import * as migrations from '../migrations/migrations.mjs'
import * as examples from '../pull-request/examples/examples.mjs'
import * as mechanical from '../pull-request/mechanical/mechanical.mjs'
import * as prBody from '../pull-request/pr-body/pr-body.mjs'
import * as size from '../pull-request/size/size.mjs'
import * as temporaries from '../pull-request/temporaries/temporaries.mjs'

export const CHECKS = [
  branch,
  commits,
  prBody,
  size,
  temporaries,
  examples,
  acceptanceOrder,
  author,
  emails,
  paidPlan,
  duplication,
  migrations,
  mechanical,
]
const REQUIRED_ENV = ['BASE_SHA', 'HEAD_SHA', 'HEAD_REF', 'GH_REPO']

export function runChecks(checks, { ctx, log = console.log }) {
  let failed = 0
  for (const { name, check } of checks) {
    let result
    try {
      result = check(ctx)
    } catch (error) {
      result = { errors: [error.message] }
    }
    const { errors = [], warnings = [] } = result
    if (errors.length) failed++
    log(`${errors.length ? 'FAIL' : 'PASS'} ${name}`)
    for (const error of errors) log(`  - ${error}`)
    for (const warning of warnings) log(`::warning::${name}: ${warning}`)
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
