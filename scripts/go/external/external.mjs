// The review of CodeRabbit or Sourcery: a free extra, waited for a while and never a reason to stop.
import { isFixEntry, textOf } from '../go.diary.mjs'
import { externalReview } from '../ticket/ticket.pr.mjs'
import { answersPrompt } from '../ticket/ticket.prompts.mjs'
import { pushChecked } from '../ticket/ticket.repo.mjs'
import { fix, say } from '../ticket/ticket.work.mjs'
import { ANSWERS, answersText, parseAnswers } from './external.answers.mjs'
import { replyToAll } from './external.reply.mjs'
import { askReview, waitedFor } from './external.wait.mjs'

/** Answers them on the PR, and gives the ids of those that had nothing to be answered with. */
async function reply(job, review) {
  const { left, refused, open } = await replyToAll(job, review)
  if (refused) {
    const what = refused === 1 ? 'una respuesta' : `${refused} respuestas`
    job.view.entry(`! GitHub no acepta ${what} a los comentarios: sigo con la PR`)
  }
  if (open) {
    const what = open === 1 ? 'un hilo ya respondido' : `${open} hilos ya respondidos`
    const text = `No se ha podido cerrar ${what} de la PR: con la respuesta basta`
    await say(job, { mark: '◆', text })
  }
  return left
}

/** Has the comments looked at, answers them and says how each one ended. */
async function attendComments(job, { who, text, ids }) {
  const { state, files, folder, diary } = job
  if (!state.isExternalTold) {
    files.remove(ANSWERS)
    state.isExternalTold = true
    const count = ids.length
    const some = count ? `${count} ${count === 1 ? 'comentario' : 'comentarios'}` : 'comentarios'
    const look = count === 1 ? 'lo miro' : 'los miro'
    await say(job, { mark: '!', text: `${who} deja ${some}: ${look}` })
  }

  const before = folder.head()
  // Cut while it was answering: they are already looked at.
  if (!state.isExternalFixed) {
    files.write('external.md', text)
    await fix(job, {
      ...{ file: 'external.md', what: `${who}, an external reviewer, says this.` },
      more: answersPrompt(job.ticket),
    })
    state.isExternalFixed = true
    await say(job, {})
  }

  // The commit an answer names has to be on the PR before it. When the push has to wait, `update`
  // brings master in and pushes, and they are answered the next time round.
  await pushChecked(job)
  if (job.pushed !== folder.head()) return

  const answers = parseAnswers(files.read(ANSWERS))
  // A cut may have left it fixed before: its line is in the diary.
  const lastOf = (isIt) => diary.entries.findLastIndex(isIt)
  const isFixed =
    folder.head() !== before || lastOf(isFixEntry) > lastOf((entry) => textOf(entry)[0] === '!')
  const unsaid = isFixed ? 'corregido lo que era cierto' : 'nada que corregir'
  const left = await reply(job, { answers, ids })
  // A fix that is not on the PR is only told as unanswered.
  const ended = answers.filter(({ id }) => !left.includes(id))
  const { counts, reasons } = answersText(ended)
  const count = left.length
  const unanswered = count ? `. ${count === 1 ? 'Queda' : 'Quedan'} ${count} sin responder` : ''
  state.external = who
  const end = [`${counts || unsaid}${unanswered}`, ...reasons].join('\n· ')
  await say(job, { mark: '✓', text: `Comentarios de ${who} mirados: ${end}` })
}

/** Gives the reviewer the merge has to wait for, or null. There is one review for each PR. */
export async function attendExternal(job) {
  const { gh, state } = job
  if (state.external) return null
  if (!state.asked) await askReview(job, 'CodeRabbit')
  const reads = [gh.comments, gh.reviews, gh.reviewComments].map((read) => read(state.pr))
  const review = externalReview(await Promise.all(reads))
  const { who, isClean } = review
  if (!who) return waitedFor(job, review)
  if (isClean) {
    state.external = who
    await say(job, { mark: '✓', text: `${who} ha revisado la PR: sin comentarios` })
  } else await attendComments(job, review)
  // Its comments are not answered yet when the push of their fix has to wait.
  return state.external ? null : who
}
