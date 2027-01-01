// The SHA the environment served before the one it serves now. A run started again after publishing finds
// its own SHA in /health, so without this its range of commits is empty and its tickets stay open.
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isAncestor, isKnownCommit, WORKERS } from '../deploy.stale.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const FULL_SHA = /^[0-9a-f]{40}$/

/** '' when it is not among the last versions, or they cannot be read: the deploy itself is done. */
export function previousSha({ env, sha }, io) {
  try {
    const cwd = join(ROOT, WORKERS[0].dir)
    const list = (what) =>
      JSON.parse(io.run('wrangler', [what, 'list', '--env', env, '--json'], { cwd }))
    // The tag is the SHA; a changed secret leaves a version without one.
    const tagOf = new Map(list('versions').map((v) => [v.id, v.annotations?.['workers/tag']]))
    // Wrangler uploads a version and then deploys it, so a cut between both leaves one never served:
    // only the deployments say what was. They come oldest first.
    const tags = list('deployments')
      .reverse()
      .flatMap((deployment) => deployment.versions.map((v) => tagOf.get(v.version_id)))
    const previous = tags.find(
      (tag) =>
        tag !== sha &&
        FULL_SHA.test(tag ?? '') &&
        isKnownCommit(tag, io) &&
        isAncestor(io, { sha: tag, tip: sha }),
    )
    io.log(`Before ${sha}, ${env} served ${previous ?? 'a version that is not known'}.`)
    return previous ?? ''
  } catch (error) {
    io.log(`The version ${env} served before ${sha} could not be read: ${error.message}`)
    return ''
  }
}
