// One ticket, from its text to staging. Every step first looks at what is already there (the
// branch, the PR, CI, the merge), so starting and resuming are the same road.
import { fixBody, fixTitle, forceTitle, isGoodTitle } from '../../git/message/message.mjs'
import { slug } from '../folder/folder.mjs'
import { openDiary, withMark } from '../go.diary.mjs'
import { counted, INTERVENTIONS } from '../go.summary.mjs'
import { noticeStopped, noticeWorking, parseTry, TRY } from '../notice/notice.mjs'
import { review } from '../review/review.mjs'
import { planSteps } from '../steps/steps.mjs'
import { Stop } from './ticket.errors.mjs'
import { attendPr, isDeployed, repair, update } from './ticket.merge.mjs'
import { buildPrompt, titlePrompt } from './ticket.prompts.mjs'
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
  const unwritten = ['pr.md', TRY].find((name) => !files.read(name).trim())
  if (unwritten) return `${unwritten} is not written`
  if (parseTry(files.read(TRY)).isClear) return null
  return `the first line of ${TRY} has to be only the path of a screen, with no company in it (/companies instead of /c/…), or «Sin pantalla que probar» and why`
}

// Until there is a plan nothing is built; the diary says when that changes, as its first step begins.
const buildStatus = ({ files }) =>
  planSteps(files.read('plan.md')).all ? 'construyendo' : 'preparando'

// With its steps done, what the agent has left is what the delivery needs: the text of the PR.
function buildPhase({ files }) {
  const { all, next } = planSteps(files.read('plan.md'))
  if (!all) return 'Preparando'
  return next ? 'Construyendo' : 'Preparando la entrega'
}

async function build(job) {
  const { ticket, state, decisions, diary } = job
  const stopped = diary.blockedBefore()
  await say(job, { status: buildStatus(job) })
  for (let run = 1; missing(job); run++) {
    if (run > TRIES) throw new Stop('El agente no consigue terminarlo tras varios intentos.')
    job.view.phase(buildPhase(job))
    state.isBuilt = false
    const { branch } = state
    const what = { branch, decisions, stopped, missing: missing(job) }
    await work(job, buildPrompt({ ...ticket, ...what }))
  }
  state.isBuilt = true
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
  job.view.phase('Abriendo la PR')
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

function total({ state, diary, now, ticket }) {
  // One that the deploy closed ended then, however late it is told.
  const end = ticket.closedAt ? new Date(ticket.closedAt) : now()
  const minutes = Math.round((end - new Date(state.since)) / MINUTE)
  const time = `${Math.floor(minutes / 60)} h ${minutes % 60} min`
  const decisions = counted(withMark(diary.entries, '◆').length, ['decisión', 'decisiones'])
  const interventions = counted(state.interventions, INTERVENTIONS)
  return `Total: ${time} · ${decisions} para revisar · ${interventions}`
}

// The phase it was in, said before the folder is ready: that can take minutes.
function phaseOf(job) {
  const { state } = job
  if (state.merged) return 'Desplegando en staging'
  if (state.pr) return 'Esperando los tests'
  return state.isBuilt ? 'Revisando' : buildPhase(job)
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
  // Before it is said to be done: a cut in between would leave it without its notice.
  await noticeWorking(job)
  await say(job, { mark: '✓', text: `Funciona en staging. ${total(job)}`, status: 'hecho' })
  await gh.close(ticket.number)
  folder.updateMain()
}

/** { outcome: 'done' | 'skipped' | 'broken', why, decisions, interventions, rest } */
export async function doTicket(context) {
  const { ticket, folder, gh, view, place } = context
  if (place?.all > 1) {
    const prd = place.isPrd && (await gh.prd(ticket.number))
    view.place([`Ticket ${place.at} de ${place.all}`, prd?.title].filter(Boolean).join(' · '))
  } else view.gap()
  view.title(`#${ticket.number} ${ticket.title}`)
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
  await diary.begin()
  const job = { ...context, files, diary, state }
  try {
    await drive(job)
    const result = end('done')
    folder.clean(ticket.number, new Date(state.since))
    return result
  } catch (error) {
    context.view.phase(null)
    if (!(error instanceof Stop)) {
      files.write('error.log', `${error.stack}\n`)
      await noticeStopped(job, error)
      throw error
    }
    const interventions = state.interventions + 1
    Object.assign(state, { isStopped: true, tries: 0, status: 'parado', interventions })
    diary.stop(error)
    await diary.sync()
    await noticeStopped(job, error)
    return end(error.isQueue ? 'broken' : 'skipped', error.message)
  }
}
