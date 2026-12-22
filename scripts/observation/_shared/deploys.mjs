// The prod deploys whose observation window has closed, the window of each, and the git and
// GitHub calls that read them.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { messagesLogArgs, parseRefs } from '../../smoke/smoke.verification-comment.mjs'

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
export const WINDOW_MS = 24 * 60 * 60 * 1000

// deploys: [{ sha, createdAt, deployedAt | null }]; deployedAt is the time of the success status.
export function pendingDeploys(deploys, now) {
  const succeeded = deploys
    .filter((d) => d.deployedAt)
    .sort((a, b) => a.deployedAt.localeCompare(b.deployedAt))
  const pending = []
  const seen = new Set()
  let from = null
  for (const deploy of succeeded) {
    // A redeploy of the same SHA keeps the window of its first deploy.
    if (seen.has(deploy.sha)) continue
    seen.add(deploy.sha)
    if (Date.parse(deploy.deployedAt) + WINDOW_MS <= now.getTime())
      pending.push({
        sha: deploy.sha,
        deployedAt: deploy.deployedAt,
        from,
        newerShas: deploys.filter((d) => d.createdAt > deploy.deployedAt).map((d) => d.sha),
      })
    from = deploy.sha
  }
  return pending
}

export function windowOf(deploy) {
  const start = Date.parse(deploy.deployedAt)
  return { start, end: start + WINDOW_MS }
}

// biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
export function run(command, args, { input, env } = {}) {
  return execFileSync(command, args, {
    cwd: ROOT,
    env,
    encoding: 'utf8',
    input,
    stdio: [input == null ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  })
}

export const ghJson = (args) => JSON.parse(run('gh', ['api', ...args]))

export const ghLines = (args) =>
  run('gh', ['api', '--paginate', ...args, '--jq', '.[]'])
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))

export function descendsFrom(ancestor) {
  return (sha) => {
    try {
      run('git', ['merge-base', '--is-ancestor', ancestor, sha])
      return true
    } catch {
      return false
    }
  }
}

export function issuesOf(deploy) {
  try {
    return parseRefs(run('git', messagesLogArgs(deploy.sha, deploy.from)))
  } catch {
    // A partial range would judge some tickets and silently forget the rest.
    throw new Error(
      `${deploy.from ?? ''}..${deploy.sha} is not in the history: check out the full history (fetch-depth: 0).`,
    )
  }
}
