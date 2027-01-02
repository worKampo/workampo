// Which Workers a deploy takes: the stale-run check against origin/master and the Workers changed
// since the SHA the environment serves.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

export const WORKERS = [{ package: '@workampo/api', dir: 'apps/api' }]
// Published and undone on its own (ADR-0060), by backoffice/backoffice.mjs, after the app's, which migrates the
// databases both use. It builds itself: its Worker and its pages are the same package.
export const BACKOFFICE = {
  package: '@workampo/bo',
  dir: 'apps/bo',
  build: '@workampo/bo',
  bundle: 'dist/worker',
  migrates: false,
}

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const HEALTH_TIMEOUT_MS = 10 * 1000
const TIP_REF = 'refs/deploy/master-tip'

export function affectedWorkers(affectedPackages, workers) {
  return workers.filter((worker) => affectedPackages.includes(worker.package))
}

export async function selectWorkers(io, { env, sha, workers = WORKERS }) {
  const deployed = await io.deployedSha(env)
  // /health is untrusted input: a ref like master~3 would pass cat-file and reach the turbo range.
  if (
    typeof deployed !== 'string' ||
    !/^[0-9a-f]{40}$/.test(deployed) ||
    !isKnownCommit(deployed, io)
  ) {
    io.log(`No deployed SHA known in ${env}: deploying every Worker.`)
    return { workers, from: '' }
  }
  io.log(`${env} serves ${deployed}; target is ${sha}.`)
  return { workers: workersChanged(io, { from: deployed, to: sha, workers }), from: deployed }
}

function workersChanged(io, { from, to, workers }) {
  const listing = JSON.parse(
    io.run('turbo', ['ls', '--filter', `...[${from}...${to}]`, '--output', 'json']),
  )
  return affectedWorkers(
    listing.packages.items.map((item) => item.name),
    workers,
  )
}

// Runs of older pushes can start late: deploying one would roll back a newer Worker change on master.
// Later commits that touch no Worker (docs only) never deploy anything, so they do not make a run stale.
export function staleReason(sha, io) {
  const tip = fetchMasterTip(io.run)
  if (tip === sha) return null
  // A shallow clone hides the ancestry, so every run would look stale.
  if (io.run('git', ['rev-parse', '--is-shallow-repository']).trim() === 'true')
    throw new Error(
      'The clone is shallow: checking for a newer deploy needs the full history (fetch-depth: 0).',
    )
  if (!isAncestor(io, { sha, tip })) return `${sha} is not on origin/master (at ${tip})`
  const workers = workersChanged(io, { from: sha, to: tip, workers: [...WORKERS, BACKOFFICE] })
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

export function isAncestor(io, { sha, tip }) {
  try {
    io.run('git', ['merge-base', '--is-ancestor', sha, tip])
    return true
  } catch (error) {
    // Exit code 1 is "not an ancestor"; any other failure is a git error, not a stale run.
    if (error.status === 1) return false
    throw error
  }
}

export function isKnownCommit(sha, io) {
  try {
    io.run('git', ['cat-file', '-e', `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}

const environmentOf = (env) =>
  parse(readFileSync(join(ROOT, 'project.yaml'), 'utf8')).environments[env]

/** The address of an environment's backoffice, or undefined while it has none. */
export const backofficeUrl = (env) => environmentOf(env).backoffice?.url

export const deployedSha = (env) => servedSha(environmentOf(env).url)

export async function servedSha(url) {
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
