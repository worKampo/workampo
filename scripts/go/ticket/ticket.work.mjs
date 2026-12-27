// Running the agent on a ticket and telling what happens while it works.
import { fixPrompt } from './ticket.prompts.mjs'

export const MINUTE = 60_000
export const TRIES = 4

/** The ticket cannot go on. */
export class Stop extends Error {}
/** Nor can the ones after it. */
export const queueStop = (why) => Object.assign(new Stop(why), { isQueue: true })

export async function say(job, { mark, text, status }) {
  if (status) job.state.status = status
  if (mark) job.diary.add(mark, text)
  await job.diary.sync()
}

export function push(job) {
  const head = job.folder.head()
  if (head === job.pushed || !job.folder.ahead()) return
  job.folder.push(job.state.branch)
  job.pushed = head
}

/** Runs the agent once, waiting out the subscription's limit; stops if only the person can go on. */
export async function work(job, prompt) {
  const { sleep, view, diary } = job
  const entries = []
  const publish = async (how) => {
    entries.push(...(await diary.sync(how)))
    push(job)
  }
  let isRunning = true
  const watch = (async () => {
    while (isRunning) {
      await sleep(15_000)
      // What fails now is written the next time.
      await publish({ isWriting: true }).catch((error) => view.log(error.message))
    }
  })()
  const result = await job.runAgent(prompt).finally(() => {
    isRunning = false
  })
  await watch
  await publish()
  if (result.fatal) throw queueStop(result.fatal)
  const blocked = entries.find((entry) => entry.startsWith('■'))
  if (blocked) throw Object.assign(new Stop(blocked.slice(2)), { isSaid: true })
  if (result.limitUntil) {
    const { limitUntil } = result
    const until = `sigo a las ${limitUntil.toTimeString().slice(0, 5)}`
    const before = view.phase('Esperando al límite de la suscripción', until)
    await sleep(Math.max(0, limitUntil - job.now()) + MINUTE)
    view.phase(before)
    return work(job, prompt)
  }
  view.doing(null)
  if (!result.isOk) view.log(`El agente terminó con un error: ${result.text || result.errors}`)
}

export async function fix(job, { file, what, more }) {
  for (let run = 1; run === 1 || !job.folder.isClean(); run++) {
    if (run === TRIES) throw new Stop('El agente deja cambios a medias.')
    job.view.phase('Corrigiendo')
    await work(job, fixPrompt({ number: job.ticket.number, file, what, more }))
  }
}
