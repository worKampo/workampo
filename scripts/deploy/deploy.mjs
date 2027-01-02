// The only way to deploy, by hand and from CI (ADR-0092):
//   node scripts/deploy/deploy.mjs <stg|prod> [--all] [--allow-stale]
// Wrangler reads CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID; source maps need SENTRY_AUTH_TOKEN,
// SENTRY_ORG and SENTRY_PROJECT. Tokens are only passed to child processes through the environment.
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { assertNoFakeProvider } from '../build/no-fake-provider/no-fake-provider.mjs'
import { buildVersion } from '../build/spa-version/spa-version.mjs'
import { migrationFiles, seedFiles } from '../db/_shared/d1.mjs'
import { smoke } from '../smoke/smoke.mjs'
import { deployBackoffice } from './backoffice/backoffice.mjs'
import { run } from './deploy.run.mjs'
import {
  backofficeUrl,
  deployedSha,
  selectWorkers,
  servedSha,
  staleReason,
  WORKERS,
} from './deploy.stale.mjs'
import { deployMessage, deployWorker, removeMaps } from './deploy.worker.mjs'
import { previousSha } from './previous-sha/previous-sha.mjs'

export const ENVIRONMENTS = ['stg', 'prod']
const USAGE = 'Usage: node scripts/deploy/deploy.mjs <stg|prod> [--all] [--allow-stale]'
const FLAGS = ['--all', '--allow-stale']

export function parseArgs(argv) {
  const [env, ...rest] = argv
  if (!ENVIRONMENTS.includes(env)) throw new Error(`Missing or unknown environment. ${USAGE}`)
  if (rest.some((arg) => !FLAGS.includes(arg))) throw new Error(`Unknown argument. ${USAGE}`)
  return { env, all: rest.includes('--all'), allowStale: rest.includes('--allow-stale') }
}

// `from` is the SHA the environment served before the deploy, or '' when unknown.
export async function deploy({ env, all, allowStale = false }, io) {
  const sha = io.run('git', ['rev-parse', 'HEAD']).trim()
  const stale = allowStale ? null : staleReason(sha, io)
  if (stale) {
    io.log(`${stale}. Nothing deployed.`)
    return { workers: [], from: '' }
  }
  // `current`: the staleness check ran and passed, so this run's tickets can close after its smoke.
  const current = !allowStale
  const { workers, from } = all
    ? { workers: WORKERS, from: '' }
    : await selectWorkers(io, { env, sha })
  if (!workers.length) {
    io.log(`No Worker is affected since the deployed SHA: nothing to deploy to ${env}.`)
    // Only staging closes tickets: a run started again after publishing needs its first range.
    if (env === 'stg' && current && from === sha)
      return { workers, from, current, previous: previousSha({ env, sha }, io) }
    return { workers, from, current }
  }
  // Computed once, so the web build and every Worker carry the same version (R8: invalid throws).
  const spa = buildVersion({ env: io.env, run: io.run })
  const message = deployMessage(sha, io.run('git', ['log', '-1', '--format=%s']).trim())
  for (const worker of workers) {
    io.log(`Deploying ${worker.package} to ${env} (${message}, SPA ${spa.version}).`)
    deployWorker({ worker, env, sha, message, spa }, io)
  }
  return { workers, from, current }
}

// The workflow skips the smoke and the comment when nothing was deployed;
// current=true lets it close the run's tickets once staging and its smoke are green (ADR-0092).
export function githubOutput({ workers, from, current }) {
  return `deployed=${workers.length > 0}\nfrom=${from}\n${current ? 'current=true\n' : ''}`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
  const io = {
    run,
    deployedSha,
    servedSha,
    backofficeUrl,
    smoke,
    removeMaps,
    assertNoFakeProvider,
    readFile: (path) => readFileSync(path, 'utf8'),
    migrationFiles,
    seedFiles,
    env: process.env,
    log: console.log,
  }
  const result = await deploy(args, io)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, githubOutput(result))
  // Every later step gets it; `from` stays as it is, since the workflow compares it with the SHA.
  if (process.env.GITHUB_ENV && result.previous)
    appendFileSync(process.env.GITHUB_ENV, `DEPLOY_PREVIOUS_SHA=${result.previous}\n`)
  // After the outputs, which are only about the app: one that fails here leaves them written and ends the step in red.
  // Only a stale run has no `current`: the newer commit's own run publishes both.
  if (result.current !== undefined) await deployBackoffice(args, io)
}
