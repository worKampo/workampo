// Publishes the backoffice after the app and checks that it serves the new code. It is here and not in the workflow,
// whose steps look only at the app: each of the two is published, and undone, on its own (ADR-0060).
import { buildVersion } from '../../build/spa-version/spa-version.mjs'
import { BACKOFFICE, selectWorkers } from '../deploy.stale.mjs'
import { deployMessage, deployWorker } from '../deploy.worker.mjs'

/** Whether it published it. Throws when what it published does not answer: the run ends in red. */
export async function deployBackoffice({ env, all }, io) {
  const url = io.backofficeUrl(env)
  if (!url) {
    io.log(`There is no backoffice in ${env} yet: nothing to deploy.`)
    return false
  }

  const sha = io.run('git', ['rev-parse', 'HEAD']).trim()
  const workers = [BACKOFFICE]
  const selected = all
    ? { workers }
    : await selectWorkers({ ...io, deployedSha: () => io.servedSha(url) }, { env, sha, workers })
  if (!selected.workers.length) {
    io.log(`The backoffice of ${env} has no change since the deployed SHA: nothing to deploy.`)
    return false
  }

  const spa = buildVersion({ env: io.env, run: io.run, dir: BACKOFFICE.dir })
  const message = deployMessage(sha, io.run('git', ['log', '-1', '--format=%s']).trim())
  io.log(`Deploying ${BACKOFFICE.package} to ${env} (${message}, SPA ${spa.version}).`)
  deployWorker({ worker: BACKOFFICE, env, sha, message, spa }, io)
  if (!(await io.smoke(url, sha)))
    throw new Error(`The backoffice at ${url} does not serve ${sha}.`)
  return true
}
