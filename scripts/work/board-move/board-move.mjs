import { moveCard } from '../board/move-card.mjs'
import { viewIssue } from '../github-cli.mjs'

export function boardMove(io, { args, config }) {
  const [number] = args.numbers
  const issue = viewIssue(io, { number, fields: 'url', config })
  // --json prints only the result object: moveCard's own lines are muted.
  const quiet = args.json ? { ...io, log: () => {} } : io
  const moved = moveCard(quiet, {
    issueUrl: issue.url,
    column: args.column,
    args,
    config,
    strict: true,
  })
  io.log(
    args.json
      ? JSON.stringify({ number, column: args.column, moved })
      : `#${number}: ${moved ? `card moved to ${args.column}` : 'card not moved'}`,
  )
}
