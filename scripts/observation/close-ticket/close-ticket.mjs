// Closes a ticket the observation window judged clean, moves its card to Done and, when it was the
// last open ticket of its PRD, closes the PRD (ticket 299; the rule is closePrdOfLast's). A ticket
// with more PRs to come (label `pr:more`) is left as it is: the window judged one of its PRs. One with
// an open PR of its branch never gets here: observation-check reads that before any write.
import { moveCard } from '../../work/board/_shared/move-card.mjs'
import { closePrdOfLast } from '../../work/board/prd-card/prd-card.mjs'
import { closeComment } from '../../work/close/close.mjs'
import { carriesPrMore, PR_MORE } from '../../work/parts/parts.mjs'

export function closeTicket(io, { issue, config }) {
  // The labels come with the REST issue observation-check already read: checked before any write.
  if (carriesPrMore(issue.labels))
    return io.log(`#${issue.number}: carries ${PR_MORE}, more PRs to come: left open.`)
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
