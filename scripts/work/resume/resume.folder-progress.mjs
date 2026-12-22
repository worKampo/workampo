// .work/ is git-ignored (plan of 2026-12-19): before the PR the folder's progress is the current one,
// ahead of an issue comment; with the PR open, its "Progress" comment. Only the ticket's own: a folder
// may keep what an earlier ticket left.
import { join } from 'node:path'
import { parseProgress } from '../board/board.ticket-fields.mjs'
import { isProgressOf, PROGRESS_FILE } from '../github-cli/github-cli.mjs'

/**
 * Puts the folder's progress on `ticket` (text, source and the fields buildTicket derives) when the
 * ticket has no PR and the file is its own. Returns whether the folder's temporaries are the ticket's:
 * its own progress, or, with the PR open (`pr` removed the progress), the folder on its branch.
 */
export function readFolderProgress(io, { ticket, number, dir }) {
  const path = join(dir, PROGRESS_FILE)
  const local = io.exists(path) ? io.readFile(path) : null
  const isOwn = isProgressOf(local, number)
  if (!ticket.pr && isOwn) {
    const fields = parseProgress(local)
    Object.assign(ticket, {
      progress: local,
      progressSource: `${PROGRESS_FILE} in the ticket folder`,
      step: fields.step ?? null,
      next: fields.next ?? null,
      waitingForHuman: fields['waiting for human'] ?? null,
      openQuestions: fields['open questions'] ?? null,
    })
  }
  return isOwn || Boolean(ticket.pr)
}
