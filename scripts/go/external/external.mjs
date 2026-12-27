// The review of CodeRabbit or Sourcery: a free extra, read when it comes and never waited for.
import { textOf } from '../go.diary.mjs'
import { externalReview } from '../ticket/ticket.pr.mjs'
import { answersPrompt } from '../ticket/ticket.prompts.mjs'
import { fix, say } from '../ticket/ticket.work.mjs'
import { ANSWERS, answersText, parseAnswers } from './external.answers.mjs'

/** Has the comments looked at, and says how each one ended. */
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

  files.write('external.md', text)
  const before = folder.head()
  await fix(job, {
    ...{ file: 'external.md', what: `${who}, an external reviewer, says this.` },
    more: answersPrompt(job.ticket),
  })

  const answers = parseAnswers(files.read(ANSWERS))
  // A cut may have left it fixed before: its line is in the diary.
  const marks = diary.entries.map((entry) => textOf(entry)[0])
  const isFixed = folder.head() !== before || marks.lastIndexOf('✗') > marks.lastIndexOf('!')
  const unsaid = isFixed ? 'corregido lo que era cierto' : 'nada que corregir'
  const { counts, reasons } = answersText(answers) ?? { counts: unsaid, reasons: [] }
  const open = ids.filter((id) => !answers.some((answer) => answer.id === id)).length
  const left = open ? `. ${open === 1 ? 'Queda' : 'Quedan'} ${open} sin responder` : ''
  state.external = who
  const end = [`${counts}${left}`, ...reasons].join('\n· ')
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
