// Uploading the branch, also when the agent undid or redid a commit that was already in GitHub: both
// are joined with the content of the local one. Nothing is forced, nor joined if it is not ours.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { isNetwork, Stop } from '../ticket/ticket.errors.mjs'

const MASTER = 'refs/remotes/origin/master'
const remoteOf = (branch) => `refs/remotes/origin/${branch}`

/** `run`, `attempt`, `remote` and `fetch` are the ticket folder's own Git. */
export function createPush({ dir, url, run, attempt, remote, fetch }) {
  const pushedPath = (number) => join(dir, '.work', String(number), 'pushed')
  const list = (...refs) =>
    run(['rev-list', ...refs])
      .split('\n')
      .filter(Boolean)
  const isIn = (commit, other) => attempt(['merge-base', '--is-ancestor', commit, other]) !== null

  /** The commits GitHub's branch has and the local one does not: { undone, foreign }. */
  const missing = ({ branch, number }) => {
    const path = pushedPath(number)
    const pushed = new Set(existsSync(path) ? readFileSync(path, 'utf8').split('\n') : [])
    const all = list(remoteOf(branch), '^HEAD', `^${MASTER}`)
    return {
      undone: all.filter((sha) => pushed.has(sha)),
      foreign: all.filter((sha) => !pushed.has(sha)),
    }
  }
  const refuseForeign = (what) => {
    const { foreign } = missing(what)
    if (!foreign.length) return
    const names = foreign.map((sha) => run(['log', '-1', '--format=%h «%s»', sha])).join(', ')
    throw new Stop(`En GitHub hay commits que no subió pnpm go, y no los toco: ${names}`)
  }

  const send = ({ branch, number, sha, isOnce }) => {
    const isKnown = attempt(['rev-parse', '--verify', remoteOf(branch)]) !== null
    const fresh = list(sha, `^${MASTER}`, ...(isKnown ? [`^${remoteOf(branch)}`] : []))
    const path = pushedPath(number)
    mkdirSync(dirname(path), { recursive: true })
    // Before the push: a cut right after it must not make them someone else's.
    appendFileSync(path, fresh.map((commit) => `${commit}\n`).join(''))
    remote(['push', url, `${sha}:refs/heads/${branch}`], { isOnce })
    run(['update-ref', remoteOf(branch), sha])
    return sha
  }

  // The agent may be working: only the branch moves, to a commit with the same files, and never
  // while Git is writing. Null when it has to wait.
  const unite = ({ branch, number, sha }) => {
    const lock = resolve(dir, run(['rev-parse', '--git-path', 'index.lock']))
    if (existsSync(lock) || run(['branch', '--show-current']) !== branch) return null
    // Without the part of master that GitHub's branch has, the PR would undo it in master. `update`
    // brings master in before its push.
    if (!isIn(run(['merge-base', MASTER, remoteOf(branch)]), sha)) return null
    const parents = ['-p', sha, '-p', remoteOf(branch)]
    const text = ['-m', 'chore: join what was undone', '-m', `Refs: #${number}`]
    const united = run(['commit-tree', `${sha}^{tree}`, ...parents, ...text])
    // Fails if the agent has just made another commit.
    return attempt(['update-ref', `refs/heads/${branch}`, united, sha]) === null ? null : united
  }

  return {
    /** The commit that is now in GitHub, or null when it has to wait. `isOnce`: do not insist. */
    push({ branch, number, isOnce }) {
      const sha = run(['rev-parse', 'HEAD'])
      try {
        return send({ branch, number, sha, isOnce })
      } catch (error) {
        if (isNetwork(error)) throw error
        fetch(branch, { isOnce })
        if (isIn(remoteOf(branch), sha)) throw error
      }
      refuseForeign({ branch, number })
      const united = unite({ branch, number, sha })
      return united && send({ branch, number, sha: united, isOnce })
    },
    /** Brings what GitHub has and the folder does not, except what was undone here. */
    catchUp(what) {
      if (!missing(what).undone.length) attempt(['merge', '--ff-only', remoteOf(what.branch)])
      refuseForeign(what)
    },
  }
}
