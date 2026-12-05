// The only way to deploy, by hand and from CI (ADR-0013):
//   node scripts/deploy/deploy.mjs <stg|prod> [--all] [--allow-stale]
// Wrangler reads CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID; source maps need SENTRY_AUTH_TOKEN,
// SENTRY_ORG and SENTRY_PROJECT. Tokens are only passed to child processes through the environment.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { assertNoFakeProvider } from '../build/no-fake-provider.mjs'
import { buildVersion, isBuildDate } from '../build/spa-version.mjs'
import { parsePrNumber } from '../smoke/verification-comment.mjs'

export const ENVIRONMENTS = ['stg', 'prod']
export const WORKERS = [{ package: '@workampo/api', dir: 'apps/api' }]

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const SENTRY_URL = 'https://de.sentry.io'
const HEALTH_TIMEOUT_MS = 10 * 1000
const USAGE = 'Usage: node scripts/deploy/deploy.mjs <stg|prod> [--all] [--allow-stale]'
const FLAGS = ['--all', '--allow-stale']
const TIP_REF = 'refs/deploy/master-tip'

export function parseArgs(argv) {
  const [env, ...rest] = argv
  if (!ENVIRONMENTS.includes(env)) throw new Error(`Missing or unknown environment. ${USAGE}`)
  if (rest.some((arg) => !FLAGS.includes(arg))) throw new Error(`Unknown argument. ${USAGE}`)
  return { env, all: rest.includes('--all'), allowStale: rest.includes('--allow-stale') }
}

export function affectedWorkers(affectedPackages, workers) {
  return workers.filter((worker) => affectedPackages.includes(worker.package))
}

export function deployMessage(sha, subject) {
  const short = sha.slice(0, 7)
  const pr = parsePrNumber(subject)
  return pr ? `#${pr} ${short}` : short
}

export function stripJsonComments(text) {
  return text.replace(
    /("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (_, string) => string ?? '',
  )
}

export function d1Databases(wranglerJsonc, env) {
  const block = JSON.parse(stripJsonComments(wranglerJsonc)).env?.[env]
  if (!block) throw new Error(`wrangler.jsonc has no env.${env} block`)
  return (block.d1_databases ?? []).map((db) => db.database_name)
}

// A minimum later than the build would block every client of this very deploy.
export function assertMinClientVersion(wranglerJsonc, { env, buildDate }) {
  const minimum = JSON.parse(stripJsonComments(wranglerJsonc)).env?.[env]?.vars?.MIN_CLIENT_VERSION
  if (minimum === undefined) return
  if (typeof minimum !== 'string' || !isBuildDate(minimum))
    throw new Error(`MIN_CLIENT_VERSION of env.${env} is not a YYYY-MM-DDTHH:MM:SSZ date`)
  if (Date.parse(minimum) > Date.parse(buildDate))
    throw new Error(
      `MIN_CLIENT_VERSION of env.${env} is later than the SPA build date ${buildDate}`,
    )
}

async function selectWorkers(io, { env, sha }) {
  const deployed = await io.deployedSha(env)
  // /health is untrusted input: a ref like master~3 would pass cat-file and reach the turbo range.
  if (
    typeof deployed !== 'string' ||
    !/^[0-9a-f]{40}$/.test(deployed) ||
    !isKnownCommit(deployed, io)
  ) {
    io.log(`No deployed SHA known in ${env}: deploying every Worker.`)
    return { workers: WORKERS, from: '' }
  }
  io.log(`${env} serves ${deployed}; target is ${sha}.`)
  return { workers: workersChanged(io, { from: deployed, to: sha }), from: deployed }
}

function workersChanged(io, { from, to }) {
  const listing = JSON.parse(
    io.run('turbo', ['ls', '--filter', `...[${from}...${to}]`, '--output', 'json']),
  )
  return affectedWorkers(
    listing.packages.items.map((item) => item.name),
    WORKERS,
  )
}

// Runs of older pushes can start late: deploying one would roll back a newer Worker change on master.
// Later commits that touch no Worker (docs only) never deploy anything, so they do not make a run stale.
function staleReason(sha, io) {
  const tip = fetchMasterTip(io.run)
  if (tip === sha) return null
  // A shallow clone hides the ancestry, so every run would look stale.
  if (io.run('git', ['rev-parse', '--is-shallow-repository']).trim() === 'true')
    throw new Error(
      'The clone is shallow: checking for a newer deploy needs the full history (fetch-depth: 0).',
    )
  if (!isAncestor(io, { sha, tip })) return `${sha} is not on origin/master (at ${tip})`
  const workers = workersChanged(io, { from: sha, to: tip })
  if (!workers.length) {
    io.log(`origin/master is at ${tip}; the commits after ${sha} affect no Worker.`)
    return null
  }
  return `origin/master is at ${tip} and changes ${workers.map((w) => w.package).join(', ')} after ${sha}: its own run deploys it`
}

// The tip is what this fetch brought, read from a ref of its own: a separate ls-remote could see a
// newer tip than the fetch, and another fetch in the job can overwrite FETCH_HEAD.
function fetchMasterTip(run) {
  run('git', ['fetch', '--no-tags', 'origin', `+refs/heads/master:${TIP_REF}`])
  return run('git', ['rev-parse', '--verify', `${TIP_REF}^{commit}`]).trim()
}

function isAncestor(io, { sha, tip }) {
  try {
    io.run('git', ['merge-base', '--is-ancestor', sha, tip])
    return true
  } catch (error) {
    // Exit code 1 is "not an ancestor"; any other failure is a git error, not a stale run.
    if (error.status === 1) return false
    throw error
  }
}

function isKnownCommit(sha, io) {
  try {
    io.run('git', ['cat-file', '-e', `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}

function deployWorker({ worker, env, sha, message, spa }, io) {
  const cwd = join(ROOT, worker.dir)
  const wrangler = (args) => io.run('wrangler', args, { cwd })
  const config = io.readFile(join(cwd, 'wrangler.jsonc'))
  assertMinClientVersion(config, { env, buildDate: spa.buildDate })

  // The Worker serves other packages' builds (apps/web as Static Assets); build them before
  // migrating, so a failed build leaves the databases untouched.
  io.run('turbo', ['run', 'build', '--filter', `${worker.package}^...`], {
    env: { ...io.env, VITE_APP_VERSION: spa.version, VITE_APP_BUILD_DATE: spa.buildDate },
  })

  for (const db of d1Databases(config, env))
    wrangler(['d1', 'migrations', 'apply', db, '--env', env, '--remote'])

  // --upload-source-maps only makes the dry run write the .map files; nothing is uploaded.
  wrangler(['deploy', '--dry-run', '--env', env, '--outdir', 'dist', '--upload-source-maps'])
  io.assertNoFakeProvider(join(cwd, 'dist'))
  uploadSourceMaps(io, { cwd, sha })
  io.removeMaps(join(cwd, 'dist'))

  // Deploy the built bundle, not a rebuild, so it carries the debug IDs Sentry received.
  wrangler([
    'deploy',
    'dist/index.js',
    '--no-bundle',
    '--config',
    'wrangler.jsonc',
    '--env',
    env,
    '--tag',
    sha,
    '--message',
    message,
    '--var',
    `GIT_SHA:${sha}`,
    '--var',
    `APP_VERSION:${spa.version}`,
    '--var',
    `APP_BUILD_DATE:${spa.buildDate}`,
    // Passed on every deploy: a `wrangler secret put` would create an untagged version and lose the SHA.
    // The DSN only lets a client send events, so Sentry documents it as safe to expose.
    ...(io.env.SENTRY_DSN ? ['--var', `SENTRY_DSN:${io.env.SENTRY_DSN}`] : []),
  ])
}

function uploadSourceMaps(io, { cwd, sha }) {
  if (!io.env.SENTRY_AUTH_TOKEN) {
    io.log('SENTRY_AUTH_TOKEN is not set: source maps are not uploaded to Sentry.')
    return
  }
  const missing = ['SENTRY_ORG', 'SENTRY_PROJECT'].filter((name) => !io.env[name])
  if (missing.length) throw new Error(`Missing ${missing.join(' and ')} for the Sentry upload`)
  const env = { ...io.env, SENTRY_URL }
  io.run('sentry-cli', ['sourcemaps', 'inject', 'dist'], { cwd, env })
  io.run('sentry-cli', ['sourcemaps', 'upload', '--release', sha, 'dist'], { cwd, env })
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
// current=true lets it close the run's tickets once staging and its smoke are green (ADR-0083).
export function githubOutput({ workers, from, current }) {
  return `deployed=${workers.length > 0}\nfrom=${from}\n${current ? 'current=true\n' : ''}`
}

const require = createRequire(import.meta.url)
const BINARIES = {
  git: () => ['git'],
  turbo: () => [process.execPath, require.resolve('turbo/bin/turbo')],
  'sentry-cli': () => [process.execPath, require.resolve('@sentry/cli/bin/sentry-cli')],
  // Wrangler is a dependency of each Worker, not of the root workspace.
  wrangler: (cwd) => [
    process.execPath,
    join(cwd, 'node_modules', 'wrangler', 'bin', 'wrangler.js'),
  ],
}

// biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
export function run(command, args, { cwd = ROOT, env = process.env } = {}) {
  const [file, ...prefix] = BINARIES[command](cwd)
  // Only output we parse is captured; a build shows its log in CI.
  const isCaptured = command === 'git' || (command === 'turbo' && args[0] === 'ls')
  return execFileSync(file, [...prefix, ...args], {
    cwd,
    env,
    encoding: 'utf8',
    stdio: ['ignore', isCaptured ? 'pipe' : 'inherit', isCaptured ? 'pipe' : 'inherit'],
  })
}

async function deployedSha(env) {
  const { url } = parse(readFileSync(join(ROOT, 'project.yaml'), 'utf8')).environments[env]
  try {
    const response = await fetch(`${url.replace(/\/+$/, '')}/health`, {
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    })
    if (response.status !== 200) return null
    return (await response.json())?.sha ?? null
  } catch {
    return null
  }
}

function removeMaps(dir) {
  for (const file of readdirSync(dir, { recursive: true }))
    if (file.endsWith('.map')) rmSync(join(dir, file))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
  const result = await deploy(args, {
    run,
    deployedSha,
    removeMaps,
    assertNoFakeProvider,
    readFile: (path) => readFileSync(path, 'utf8'),
    env: process.env,
    log: console.log,
  })
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, githubOutput(result))
}
