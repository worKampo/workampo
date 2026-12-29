// Deploys one Worker: build, migrations, dry run, the Sentry source maps upload and their removal,
// then `wrangler deploy` of the built bundle.
import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePrNumber } from '../smoke/smoke.verification-comment.mjs'
import { assertMinClientVersion, d1Databases } from './deploy.wrangler-config.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const SENTRY_URL = 'https://de.sentry.io'

export function deployMessage(sha, subject) {
  const short = sha.slice(0, 7)
  const pr = parsePrNumber(subject)
  return pr ? `#${pr} ${short}` : short
}

export function deployWorker({ worker, env, sha, message, spa }, io) {
  const cwd = join(ROOT, worker.dir)
  const wrangler = (args) => io.run('wrangler', args, { cwd })
  const config = io.readFile(join(cwd, 'wrangler.jsonc'))
  assertMinClientVersion(config, { env, buildDate: spa.buildDate })

  // The Worker serves other packages' builds (apps/web as Static Assets); build them before
  // migrating, so a failed build leaves the databases untouched.
  io.run('turbo', ['run', 'build', '--filter', `${worker.package}^...`], {
    env: {
      ...io.env,
      VITE_APP_VERSION: spa.version,
      VITE_APP_BUILD_DATE: spa.buildDate,
      // What is a draft stays out of production (scripts/build/changelog/changelog.mjs).
      DEPLOY_ENVIRONMENT: env,
    },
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

export function removeMaps(dir) {
  for (const file of readdirSync(dir, { recursive: true }))
    if (file.endsWith('.map')) rmSync(join(dir, file))
}
