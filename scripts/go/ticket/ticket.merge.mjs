// From an open PR to its merge working in staging.
import { textOf } from '../go.diary.mjs'
import { queueStop, Stop, tellTrouble } from './ticket.errors.mjs'
import { ciVerdict, externalReview, failureLog } from './ticket.pr.mjs'
import { dismissPrompt } from './ticket.prompts.mjs'
import { fix, MINUTE, push, say, TRIES } from './ticket.work.mjs'

/** The branch with master inside and in GitHub: a PR that is behind can neither run CI nor merge. */
export async function update(job) {
  // Not clean: a fix that was cut halfway.
  for (let run = 1; !job.folder.isClean() || !job.folder.mergeMaster(); run++) {
    if (run === TRIES) throw new Stop('No consigue poner la rama al día con master.')
    job.files.write('ci.log', 'See git status and git diff.')
    await fix(job, { file: 'ci.log', what: 'The folder has conflicts, or work cut halfway.' })
  }
  push(job)
}

// The agent's summary of each comment that was not a problem, one line each.
const dismissedLines = (text) =>
  text
    .split('\n')
    .map((line) => line.replace(/^[\s·*-]+/, '').trim())
    .filter(Boolean)
    .map((line) => `\n· ${line.length > 160 ? `${line.slice(0, 159)}…` : line}`)
    .join('')

/** Has the comments looked at, and says how they ended. Nothing is answered on the PR. */
async function attendComments(job, { who, text, count }) {
  const { state, files, folder, diary } = job
  if (!state.isExternalTold) {
    state.isExternalTold = true
    const some = count ? `${count} ${count === 1 ? 'comentario' : 'comentarios'}` : 'comentarios'
    const look = count === 1 ? 'lo miro' : 'los miro'
    await say(job, { mark: '!', text: `${who} deja ${some}: ${look}` })
  }
  files.write('external.md', text)
  files.remove('dismissed.md')
  const before = folder.head()
  await fix(job, {
    ...{ file: 'external.md', what: `${who}, an external reviewer, says this.` },
    more: dismissPrompt(job.ticket),
  })
  // A cut may have left it fixed before: its line is in the diary.
  const marks = diary.entries.map((entry) => textOf(entry)[0])
  const isFixed = folder.head() !== before || marks.lastIndexOf('✗') > marks.lastIndexOf('!')
  const end = isFixed ? 'corregido lo que era cierto' : 'nada que corregir'
  const dismissed = dismissedLines(files.read('dismissed.md'))
  state.external = who
  await say(job, { mark: '✓', text: `Comentarios de ${who} mirados: ${end}${dismissed}` })
}

/** The external review is a free extra: read when it comes, never waited for. */
async function attendExternal(job) {
  const { gh, state } = job
  if (state.external) return
  const reads = [gh.comments, gh.reviews, gh.reviewComments].map((read) => read(state.pr))
  const { isAtLimit, ...review } = externalReview(await Promise.all(reads))
  const { who, isClean } = review
  if (who && !isClean) await attendComments(job, review)
  else if (who) {
    state.external = who
    await say(job, { mark: '✓', text: `${who} ha revisado la PR: sin comentarios` })
  } else if (isAtLimit && !state.isSourceryAsked) {
    await gh.ask(state.pr, '@sourcery-ai review')
    state.isSourceryAsked = true
    await say(job, {})
  }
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
    await attendExternal(job)
    await update(job)
    const sha = folder.head()
    if (last !== sha) since = job.now()
    last = sha
    const { status, failed, missing } = ciVerdict(await gh.checks(sha))
    if (status === 'green') state.merged = await merge(job, sha)
    if (state.merged) break
    if (status === 'red') await repairCi(job, { failed, sha })
    else if (job.now() - since > 120 * MINUTE) throw new Stop('La PR lleva dos horas sin avanzar.')
    else {
      const left = missing.join(', ') || 'que GitHub la fusione'
      job.view.phase('Esperando a la CI', `${missing.length > 1 ? 'faltan' : 'falta'} ${left}`)
      await job.sleep(MINUTE)
    }
  }
  await say(job, { mark: '✓', text: 'CI en verde, fusionada', status: 'en staging' })
}

/** True when the merge works in staging. A failed deploy is tried again once. */
export async function isDeployed(job) {
  const { gh, state } = job
  const since = job.now()
  while (job.now() - since < 60 * MINUTE) {
    const runs = await gh.deploys()
    // A newer deploy has this merge inside, and says how staging is now.
    const run = runs.some((r) => r.head_sha === state.merged) && runs[0]
    if (run?.conclusion === 'success') return true
    if (run?.status === 'completed') {
      if (run.run_attempt > 1 || !(await gh.retryDeploy(run.id))) {
        const failed = await gh.deployFailures(run.id)
        job.files.write('deploy.log', await failureLog({ gh, failed }))
        return false
      }
      await say(job, { mark: '✗', text: 'El despliegue a staging falla: lo reintento' })
    }
    job.view.phase('Esperando a staging')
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
  Object.assign(state, { isReviewed: false, isSourceryAsked: false, isExternalTold: false })
}
