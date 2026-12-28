// One ticket, from its text to staging. Every step first looks at what is already there (the
// branch, the PR, CI, the merge), so starting and resuming are the same road.
import { fixBody, fixTitle, forceTitle, isGoodTitle } from '../../git/message/message.mjs'
import { slug } from '../folder/folder.mjs'
import { openDiary, withMark } from '../go.diary.mjs'
import { planSteps } from '../steps/steps.mjs'
import { Stop } from './ticket.errors.mjs'
import { attendPr, isDeployed, repair, update } from './ticket.merge.mjs'
import { buildPrompt, reviewPrompt, titlePrompt } from './ticket.prompts.mjs'
import { fix, MINUTE, say, stopIfBlocked, TRIES, work } from './ticket.work.mjs'

function missing({ files, folder }) {
  const { steps, all, next } = planSteps(files.read('plan.md'))
  if (!all) return 'there is no plan with its steps in plan.md'
  if (next) {
    const open = steps.filter((step) => !step.isMarked).map((step) => step.number)
    return `no commit says these steps of the plan, with its line «Step: <number>»: ${open.join(', ')}`
  }
  if (!folder.isClean()) return 'there are changes without a commit'
  if (!folder.ahead()) return 'there is no commit'
  return files.read('pr.md').trim() ? null : 'pr.md is not written'
}

async function build(job) {
  const { ticket, state, decisions } = job
  await say(job, { status: 'construyendo' })
  for (let run = 1; missing(job); run++) {
    if (run > TRIES) throw new Stop('El agente no consigue terminarlo tras varios intentos.')
    job.view.phase('Construyendo')
    state.isBuilt = false
    const { branch } = state
    await work(job, buildPrompt({ ...ticket, branch, decisions, missing: missing(job) }))
  }
  state.isBuilt = true
}

async function endReview(job) {
  job.state.isReviewed = true
  await say(job, {})
}

/** A new agent that has not seen how it was made. Only a security finding asks for another pass. */
async function review(job) {
  const { ticket, state, files } = job
  if (!state.isReviewed) job.view.phase('Revisión')
  await say(job, { status: 'en revisión' })
  for (let pass = 1; !state.isReviewed; pass++) {
    if (pass > TRIES) throw new Stop('La revisión no queda bien tras varios intentos.')
    job.view.phase('Revisión')
    files.remove('review.md')
    await work(job, reviewPrompt(ticket))
    const text = files.read('review.md')
    if (!text.trim()) continue
    // Whatever is not plainly clean is for the agent to look at, however it is written.
    const isClean = /^\W*Sin fallos/i.test(text) && !/\[(fallo|seguridad)\]/i.test(text)
    if (!isClean) await fix(job, { file: 'review.md', what: 'An independent review found this.' })
    const isEnd = !/\[seguridad\]/i.test(text)
    if (isEnd) await endReview(job)
  }
}

/** pr.md as CI wants it. Only a title that has to be thought again goes back to the agent, once. */
async function prText(job) {
  const { ticket, state, files } = job
  const read = () => {
    const [first, ...rest] = files.read('pr.md').trim().split('\n')
    return { title: fixTitle(first), body: `${fixBody(rest.join('\n'), ticket.number)}\n` }
  }
  if (!isGoodTitle(read().title)) await work(job, titlePrompt(ticket))
  const { title, body } = read()
  return {
    title: isGoodTitle(title) ? title : forceTitle(title, state.repairs ? 'fix' : 'feat'),
    body,
  }
}

async function openPr(job) {
  const { state, files, folder, gh } = job
  job.view.phase('Preparando la PR')
  const text = await prText(job)
  await update(job)
  const errors = folder.prErrors({ ...text, branch: state.branch })
  if (errors) {
    files.write('ci.log', errors)
    await fix(job, { file: 'ci.log', what: 'The PR would fail its check-pr.' })
    await update(job)
  }
  const pr = await gh.openPr({ ...text, branch: state.branch })
  state.pr = pr.number
  await say(job, { mark: '✓', text: 'PR abierta', status: 'en CI' })
}

// GitHub's reality wins over what the comment says.
async function resume({ gh, state, folder, ticket }) {
  state.pr ??= (await gh.openPrOf(state.branch))?.number
  const pr = state.pr && (await gh.pr(state.pr))
  if (pr?.merged) state.merged ??= pr.merge_commit_sha
  else if (pr?.state === 'closed') state.pr = null
  if (!state.merged) folder.checkout(state.branch, ticket.number)
}

function total({ state, diary, now }) {
  const minutes = Math.round((now() - new Date(state.since)) / MINUTE)
  const time = `${Math.floor(minutes / 60)} h ${minutes % 60} min`
  const decisions = withMark(diary.entries, '◆').length
  return `Total: ${time} · ${decisions} decisiones para revisar · ${state.interventions} intervenciones`
}

// The phase it was in, said before the folder is ready: that can take minutes.
function phaseOf({ state, files }) {
  if (state.merged) return 'Esperando a staging'
  if (state.pr) return 'Esperando a la CI'
  const { done, all } = planSteps(files.read('plan.md'))
  return all && done === all ? 'Revisión' : 'Construyendo'
}

async function drive(job) {
  const { state, folder, gh, ticket, view } = job
  view.phase(phaseOf(job), 'prepara la carpeta')
  await resume(job)
  view.doing(null)
  // Cut after a ■ and with nothing left to build: it stops here, before going on to the merge.
  if (state.merged || state.pr || !missing(job)) stopIfBlocked(job)
  for (;;) {
    if (!state.merged && !state.pr) {
      if (!state.repairs) await build(job)
      await review(job)
      await openPr(job)
    }
    if (!state.merged) await attendPr(job)
    if (await isDeployed(job)) break
    await repair(job)
  }
  // Its last step closes first: the ticket ends in the line that says it works.
  state.isWorking = true
  await say(job, {})
  view.phase(null)
  await say(job, { mark: '✓', text: `Funciona en staging. ${total(job)}`, status: 'hecho' })
  await gh.close(ticket.number)
  folder.updateMain()
}

/** { outcome: 'done' | 'skipped' | 'broken', why, decisions, interventions, rest } */
export async function doTicket(context) {
  const { ticket, folder, gh, view, place } = context
  const prd = await gh.prd(ticket.number)
  if (place?.all > 1) view.ruler(`${place.at} de ${place.all}`)
  else view.gap()
  view.title(`T#${ticket.number} · ${ticket.title}`)
  view.log(`${[prd && `PRD #${prd.number} ${prd.title}`, ticket.url].filter(Boolean).join(' · ')}`)
  view.gap()
  const files = folder.files(ticket.number)
  const { own, notes } = await gh.talk(ticket.number)
  files.write('issue.md', [`# ${ticket.title}`, ticket.body, ...notes].join('\n\n---\n\n'))
  const branch = `feature/${ticket.number}-${slug(ticket.title)}`
  const diary = await openDiary({ ...context, own, branch, files })
  const { state, entries } = diary
  // A stop with ■ was counted when it happened; starting again a cut ticket is the person's too.
  if (own && !state.isStopped) state.interventions++
  state.isStopped = false
  const end = (outcome, why) => {
    const more = { rest: Number(files.read('rest')), decisions: withMark(entries, '◆') }
    return { outcome, why, interventions: state.interventions, ...more }
  }
  diary.begin()
  try {
    await drive({ ...context, files, diary, state })
    const result = end('done')
    folder.clean(ticket.number, new Date(state.since))
    return result
  } catch (error) {
    context.view.phase(null)
    if (!(error instanceof Stop)) {
      files.write('error.log', `${error.stack}\n`)
      throw error
    }
    const interventions = state.interventions + 1
    Object.assign(state, { isStopped: true, tries: 0, status: 'parado', interventions })
    // Stopped for something else, a ■ of the agent still has to stop it once the rest is done.
    const isPending = !error.isSaid && diary.blocked()
    if (!error.isSaid) diary.add('■', error.message)
    if (!isPending) diary.settle()
    await diary.sync()
    return end(error.isQueue ? 'broken' : 'skipped', error.message)
  }
}
