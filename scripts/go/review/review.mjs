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
  // A problem may be fixed in several lines.
  if (fixed >= found)
    return `${counted(found, ['fallo encontrado y corregido', 'fallos encontrados y corregidos'])}`
  const some = counted(found, ['fallo encontrado', 'fallos encontrados'])
  if (fixed) return `${some}, ${counted(fixed, ['corregido', 'corregidos'])}`
  return `${some}, ${isChanged ? 'corregido lo que era cierto' : 'nada que corregir'}`
}

/** Only a security finding asks for another pass. */
export async function review(job) {
  const { ticket, state, files, folder, diary, view } = job
  if (!state.isReviewed) view.phase('Revisión')
  await say(job, { status: 'en revisión' })
  // Saved with the ticket: a cut loses no count. `from` is where its lines of the diary begin.
  state.review ??= { from: diary.entries.length, found: 0 }
  const countFixed = () => diary.entries.slice(state.review.from).filter(isFixEntry).length
  for (let pass = 1; !state.isReviewed; pass++) {
    if (pass > TRIES) throw new Stop('La revisión no queda bien tras varios intentos.')
    view.phase('Revisión')
    files.remove('review.md')
    await work(job, reviewPrompt(ticket))
    const text = files.read('review.md')
    if (!text.trim()) continue
    const found = text.match(FOUND)?.length ?? 0
    // Whatever is not plainly clean is for the agent to look at, however it is written.
    if (found || !/^\W*Sin fallos/i.test(text)) {
      // After a cut it finds again what was left: what is fixed already is all that is added.
      const all = countFixed() + Math.max(found, 1)
      state.review.found = Math.max(state.review.found, all)
      const before = folder.head()
      await fix(job, { file: 'review.md', what: 'An independent review found this.' })
      state.review.isChanged ||= folder.head() !== before
    }
    if (/\[seguridad\]/i.test(text)) continue
    state.isReviewed = true
    const how = reviewText({ ...state.review, fixed: countFixed() })
    await say(job, { mark: '✓', text: `Revisión interna: ${how}` })
  }
}
