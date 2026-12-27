// The review of CodeRabbit or Sourcery: a free extra, read when it comes and never waited for.
import { textOf } from '../go.diary.mjs'
import { externalReview } from '../ticket/ticket.pr.mjs'
import { answersPrompt } from '../ticket/ticket.prompts.mjs'
import { fix, push, say } from '../ticket/ticket.work.mjs'
import { ANSWERS, answersText, parseAnswers } from './external.answers.mjs'
import { replyToAll } from './external.reply.mjs'

/** Answers them on the PR, and gives how many had nothing to be answered with. */
async function reply(job, review) {
  // The commit an answer names has to be on the PR before it.
  push(job)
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

  const answers = parseAnswers(files.read(ANSWERS))
  // A cut may have left it fixed before: its line is in the diary.
  const marks = diary.entries.map((entry) => textOf(entry)[0])
  const isFixed = folder.head() !== before || marks.lastIndexOf('✗') > marks.lastIndexOf('!')
  const unsaid = isFixed ? 'corregido lo que era cierto' : 'nada que corregir'
  const { counts, reasons } = answersText(answers) ?? { counts: unsaid, reasons: [] }
  const left = await reply(job, { answers, ids })
  const unanswered = left ? `. ${left === 1 ? 'Queda' : 'Quedan'} ${left} sin responder` : ''
  state.external = who
  const end = [`${counts}${unanswered}`, ...reasons].join('\n· ')
  await say(job, { mark: '✓', text: `Comentarios de ${who} mirados: ${end}` })
}

export async function attendExternal(job) {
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
