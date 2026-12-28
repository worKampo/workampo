// Running the agent on a ticket and telling what happens while it works.
import {
  isNetwork,
  queueStop,
  Stop,
  shortError,
  tellSolved,
  tellTrouble,
} from './ticket.errors.mjs'
import { fixPrompt } from './ticket.prompts.mjs'

export const MINUTE = 60_000
export const TRIES = 4

export async function say(job, { mark, text, status }) {
  if (status) job.state.status = status
  if (mark) job.diary.add(mark, text)
  await job.diary.sync()
}

export function push(job, { isOnce } = {}) {
  const { folder, state, ticket } = job
  if (folder.head() === job.pushed || !folder.ahead()) return
  job.pushed = folder.push({ branch: state.branch, number: ticket.number, isOnce })
}

// While the agent works a failure is only told: a moment later it is tried again.
function tellFailure(job, error) {
  if (error instanceof Stop) {
    const text = 'Hay algo en GitHub que no es de pnpm go: paro cuando acabe el agente'
    return tellTrouble(job, { text })
  }
  job.files.write('error.log', `${error.stack}\n`)
  const [text] = shortError(error).split('\n')
  const solved = isNetwork(error) ? 'GitHub vuelve a responder' : 'Arreglado: ya está en GitHub'
  tellTrouble(job, { text: `${text} Lo sigo intentando`, solved })
}

/** Stops for what the agent said that only the person can give. */
export function stopIfBlocked({ diary }) {
  const asks = diary.blocked().map((text) => text.slice(2))
  if (asks.length) throw Object.assign(new Stop(asks.join(' · ')), { asks })
}

/** Runs the agent once, waiting out the subscription's limit; stops if only the person can go on. */
export async function work(job, prompt) {
  const { sleep, view, diary } = job
  const publish = async (how = {}) => {
    try {
      // With its PR open each push runs the CI: a fix waits until it keeps the rules of the repo.
      if (!job.state.pr) push(job, { isOnce: how.isWriting })
    } finally {
      await diary.sync(how)
    }
    tellSolved(job)
  }
  let isRunning = true
  const watch = (async () => {
    while (isRunning) {
      await sleep(15_000)
      await publish({ isWriting: true }).catch((error) => tellFailure(job, error))
    }
  })()
  const result = await job.runAgent(prompt).finally(() => {
    isRunning = false
  })
  await watch
  await publish()
  if (result.fatal) throw queueStop(result.fatal)
  // Said with the plan, before building: the rest is done all the same, also after a limit.
  if (!result.limitUntil) stopIfBlocked(job)
  if (result.limitUntil) {
    const { limitUntil } = result
    const until = `sigo a las ${limitUntil.toTimeString().slice(0, 5)}`
    const before = view.phase('Esperando al límite de la suscripción', until)
    await sleep(Math.max(0, limitUntil - job.now()) + MINUTE)
    view.phase(before)
    return work(job, prompt)
  }
  view.doing(null)
  const failure = !result.isOk && `El agente terminó con un error: ${result.text || result.errors}`
  if (failure && failure !== job.agentFailure) view.log(failure)
  job.agentFailure = failure
}

export async function fix(job, { file, what, more }) {
  for (let run = 1; run === 1 || !job.folder.isClean(); run++) {
    if (run === TRIES) throw new Stop('El agente deja cambios a medias.')
    job.view.phase('Corrigiendo')
    await work(job, fixPrompt({ number: job.ticket.number, file, what, more }))
  }
}
