// Answers each comment of an external review on the PR, and closes its thread. It never stops the PR.
import { hideNoEntra } from '../../lib/no-entra/no-entra.mjs'
import { short } from './external.answers.mjs'

// With no «@»: a mention of a reviewer would ask for another review.
const publicText = (text) => {
  const clean = hideNoEntra(short(text.trim())).replaceAll('@', '')
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`
}

/** What to post for a line, or null when it says a fix and no commit of the PR has it. */
function replyText({ isFixed, commit, text }, folder) {
  if (!isFixed) return `No se cambia: ${publicText(text)}`
  const own = commit && folder.ownCommit(commit)
  return own ? `Corregido en \`${own}\`: ${publicText(text)}` : null
}

/** Closes the threads of those comments, and gives how many stay open. */
async function closeThreads({ gh, state, attempt }, ids) {
  if (!ids.length) return 0
  const threads = (await attempt(() => gh.threads(state.pr))) ?? []
  let open = 0
  for (const id of ids) {
    const thread = threads.find((one) => one.comment === id)
    const isClosed =
      thread?.isResolved || (thread && (await attempt(() => gh.resolveThread(thread.id))))
    if (!isClosed) open++
  }
  return open
}

/**
 * { left, refused, open }: the ids of the comments with nothing to answer, how many answers GitHub did
 * not take, and how many answered threads it did not close. What was answered before a cut is not
 * answered again.
 */
export async function replyToAll({ gh, state, folder, files }, { answers, ids }) {
  const attempt = async (action) => {
    try {
      return (await action()) ?? true
    } catch (error) {
      files.write('error.log', `${error.stack}\n`)
      return null
    }
  }
  if (!ids.length) return { left: [], refused: 0, open: 0 }
  // Not knowing what is answered, nothing is: it could be said twice.
  const before = await attempt(() => gh.answered(state.pr))
  const answered = ids.filter((id) => before?.includes(id))
  const replies = ids
    .filter((id) => !answered.includes(id))
    .map((id) => {
      const answer = answers.find((one) => one.id === id)
      return { id, body: answer ? replyText(answer, folder) : null }
    })
  const ready = replies.filter(({ body }) => body)

  let refused = 0
  for (const { id, body } of ready) {
    const isPosted = before && (await attempt(() => gh.reply({ pr: state.pr, id, body })))
    if (isPosted) answered.push(id)
    else refused++
  }
  const open = await closeThreads({ gh, state, attempt }, answered)
  const left = replies.filter(({ body }) => !body).map(({ id }) => id)
  return { left, refused, open }
}
