// The review of a ticket by a new agent that has not seen how it was made.
import { isFixEntry } from '../go.diary.mjs'
import { counted } from '../go.summary.mjs'
import { Stop } from '../ticket/ticket.errors.mjs'
import { reviewPrompt } from '../ticket/ticket.prompts.mjs'
import { fix, say, TRIES, work } from '../ticket/ticket.work.mjs'

const FOUND = /\[(?:fallo|seguridad)\]/gi

/** How it went: `found` problems, `fixed` of them, and whether the code changed at all. */
export function reviewText({ found, fixed, isChanged }) {
  if (!found) return 'sin fallos'
  if (fixed === found)
    return `${counted(found, ['fallo encontrado y corregido', 'fallos encontrados y corregidos'])}`
  const some = counted(found, ['fallo encontrado', 'fallos encontrados'])
  if (fixed) return `${some}, ${counted(fixed, ['corregido', 'corregidos'])}`
  return `${some}, ${isChanged ? 'corregido lo que era cierto' : 'nada que corregir'}`
}

/** Only a security finding asks for another pass. */
export async function review(job) {
  const { ticket, state, files, folder, diary, view } = job
  if (!state.isReviewed) view.phase('Revisando')
  await say(job, { status: 'en revisión' })
  // Saved with the ticket: a cut loses no count. `open` is what the pass under way has found, and
  // `from` where its lines of the diary begin.
  state.review ??= { from: diary.entries.length, found: 0, fixed: 0, open: 0 }
  const countFixed = () => diary.entries.slice(state.review.from).filter(isFixEntry).length
  // Each pass on its own: what one dismissed is not made up for by what another fixed, nor by a
  // problem fixed in several lines.
  const closePass = () => {
    const { found, fixed, open } = state.review
    const sums = { found: found + open, fixed: fixed + Math.min(open, countFixed()) }
    Object.assign(state.review, { ...sums, open: 0, from: diary.entries.length })
  }
  for (let pass = 1; !state.isReviewed; pass++) {
    if (pass > TRIES) throw new Stop('La revisión no queda bien tras varios intentos.')
    view.phase('Revisando')
    files.remove('review.md')
    await work(job, reviewPrompt(ticket))
    const text = files.read('review.md')
    if (!text.trim()) continue
    const found = text.match(FOUND)?.length ?? 0
    // Whatever is not plainly clean is for the agent to look at, however it is written.
    if (found || !/^\W*Sin fallos/i.test(text)) {
      // After a cut it finds again what was left: what is fixed already is all that is added, and
      // never more than what was open, as one problem may have several lines.
      const all = Math.min(state.review.open, countFixed()) + Math.max(found, 1)
      state.review.open = Math.max(state.review.open, all)
      const before = folder.head()
      await fix(job, { file: 'review.md', what: 'An independent review found this.' })
      state.review.isChanged ||= folder.head() !== before
    }
    closePass()
    if (/\[seguridad\]/i.test(text)) {
      // Saved before the next pass: a cut there would forget how this one went.
      await say(job, {})
      continue
    }
    state.isReviewed = true
    await say(job, { mark: '✓', text: `Revisión interna: ${reviewText(state.review)}` })
  }
}
