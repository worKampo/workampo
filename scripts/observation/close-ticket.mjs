// Closes a ticket the observation window judged clean, moves its card to Done and, when it was the
// last open ticket of its PRD, closes the PRD (ticket 299; the rule is closePrdOfLast's).
import { moveCard } from '../work/board/move-card.mjs'
import { closePrdOfLast } from '../work/board/prd-card.mjs'
import { closeComment } from '../work/close/close.mjs'

export function closeTicket(io, { issue, config }) {
  io.run('gh', [
    'issue',
    'close',
    String(issue.number),
    '--repo',
    config.github.repository,
    '--reason',
    'completed',
    '--comment',
    closeComment(),
  ])
  const args = { dryRun: false }
  moveCard(io, { issueUrl: issue.html_url, column: 'Done', args, config })
  // A failure closing the PRD warns and leaves the ticket closed.
  closePrdOfLast(io, { issue, args, config, by: 'the observation window' })
}
