// From an open PR to its merge working in staging.
import { attendExternal } from '../external/external.mjs'
import { unreviewedText } from '../external/external.wait.mjs'
import { pushChecked } from '../rules/rules.mjs'
import { queueStop, Stop, tellTrouble } from './ticket.errors.mjs'
import { ciVerdict, failureLog, waitText } from './ticket.pr.mjs'
import { fix, MINUTE, say, TRIES } from './ticket.work.mjs'

/** The branch with master inside, right and in GitHub: a PR that is behind can neither run CI nor merge. */
export async function update(job) {
  // Not clean: a fix that was cut halfway.
  for (let run = 1; !job.folder.isClean() || !job.folder.mergeMaster(); run++) {
    if (run === TRIES) throw new Stop('No consigue poner la rama al día con master.')
    job.files.write('ci.log', 'See git status and git diff.')
    await fix(job, { file: 'ci.log', what: 'The folder has conflicts, or work cut halfway.' })
  }
  await pushChecked(job)
}

async function repairCi(job, { failed, sha }) {
  const { gh, state, folder, files } = job
  state.tries = (state.tries ?? 0) + 1
  const names = failed.map((check) => check.name).join(', ')
  if (state.tries === TRIES) throw new Stop(`La CI sigue en rojo tras varios intentos: ${names}.`)
  await say(job, { mark: '✗', text: `La CI falla en ${names}: lo arreglo` })
  files.write('ci.log', await failureLog({ gh, failed }))
  await fix(job, { file: 'ci.log', what: `CI failed in ${names}.` })
  // Nothing to fix: a test that fails at times. Another commit runs CI again.
  if (folder.head() === sha) folder.commitNothing()
}

/** The commit of the merge, or null when GitHub does not take it yet. */
async function merge(job, sha) {
  const { gh, state, ticket } = job
  const pr = await gh.pr(state.pr)
  if (pr.merged) return pr.merge_commit_sha
  try {
    return (await gh.merge({ pr, ticket: ticket.number, sha })).sha
  } catch (error) {
    if (![405, 409].includes(error.status)) throw error
    tellTrouble(job, { text: 'GitHub aún no acepta la fusión. Lo sigo intentando' })
    return null
  }
}

export async function attendPr(job) {
  const { gh, state, folder } = job
  let since = job.now()
  let last
  while (!state.merged) {
    const reviewer = await attendExternal(job)
    await update(job)
    const sha = folder.head()
    if (last !== sha) since = job.now()
    last = sha
    const { status, failed, ...waiting } = ciVerdict(await gh.checks(sha))
    const isWaiting = status === 'green' && reviewer
    if (status === 'green' && !isWaiting) state.merged = await merge(job, sha)
    if (state.merged) break
    if (status === 'red') await repairCi(job, { failed, sha })
    else if (job.now() - since > 120 * MINUTE) throw new Stop('La PR lleva dos horas sin avanzar.')
    else {
      if (isWaiting) job.view.phase(`Esperando la revisión de ${reviewer}`)
      else job.view.phase('Esperando los tests', waitText(waiting))
      await job.sleep(MINUTE)
    }
  }
  const unreviewed = unreviewedText(state)
  if (unreviewed) job.diary.add('!', unreviewed)
  await say(job, { mark: '✓', text: 'CI en verde, fusionada', status: 'en staging' })
  job.view.note('Empieza el despliegue a staging')
}

// Merged before the oldest deploy of the list. Any other that is not in it has not started yet.
async function isTooOld({ gh, state }, runs) {
  const { merged_at: mergedAt } = await gh.pr(state.pr)
  return new Date(mergedAt) < new Date(runs.at(-1)?.created_at)
}

/** True when the merge works in staging. A failed deploy is tried again once. */
export async function isDeployed(job) {
  const { gh, state, ticket } = job
  const since = job.now()
  while (job.now() - since < 60 * MINUTE) {
    const runs = await gh.deploys()
    const own = runs.findIndex((r) => r.head_sha === state.merged)
    const later = own < 0 ? [] : runs.slice(0, own + 1)
    // The deploy closes a ticket only when it works: what fails after that is not of this one. A
    // person may close it too, so being closed is enough only when its deploy can no longer be seen.
    if (ticket.state === 'closed') {
      if (later.some((r) => r.conclusion === 'success')) return true
      if (own < 0 && (await isTooOld(job, runs))) return true
    }
    // A newer deploy has this merge inside, and says how staging is now.
    const run = later[0]
    if (run?.conclusion === 'success') return true
    if (run?.status === 'completed') {
      if (run.run_attempt > 1 || !(await gh.retryDeploy(run.id))) {
        const failed = await gh.deployFailures(run.id)
        job.files.write('deploy.log', await failureLog({ gh, failed }))
        return false
      }
      await say(job, { mark: '✗', text: 'El despliegue a staging falla: lo reintento' })
    }
    job.view.phase('Desplegando en staging')
    await job.sleep(MINUTE)
  }
  throw queueStop('El despliegue a staging no termina.')
}

/** Another PR of the same ticket: what comes next would be built on something broken. */
export async function repair(job) {
  const { state, folder, ticket } = job
  const repairs = (state.repairs ?? 0) + 1
  if (repairs === 3) throw queueStop('Staging sigue sin funcionar.')
  const branch = `feature/${ticket.number}-arreglo-${repairs}`
  await say(job, { mark: '✗', text: 'Staging falla: lo arreglo en otra PR', status: 'arreglando' })
  folder.checkout(branch, ticket.number)
  state.branch = branch
  await fix(job, {
    file: 'deploy.log',
    what: 'It is merged, but its deploy to staging failed. Write pr.md again, for the PR of the fix.',
  })
  if (!folder.ahead())
    throw queueStop('Staging falla y no es del código: repite el despliegue en GitHub.')
  Object.assign(state, { repairs, merged: null, pr: null, tries: 0, external: null })
  Object.assign(state, { isReviewed: false, isWorking: false, review: null, asked: null })
  Object.assign(state, { isExternalTold: false, isExternalFixed: false })
}
