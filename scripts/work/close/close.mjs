import { moveCard } from '../board.mjs'
import { actor, assertIdentity, viewIssue } from '../github-cli.mjs'
import { syncMaster } from '../sync/sync.mjs'

export function closeComment(learning) {
  return ['Closed as completed by `pnpm work close`.', learning && `Proposed learning: ${learning}`]
    .filter(Boolean)
    .join('\n\n')
}

export function close(io, { args, config }) {
  assertIdentity(config, io)
  const [number] = args.numbers
  const issue = viewIssue(io, { number, fields: 'number,url,state', config })
  if (issue.state === 'CLOSED') io.log(`#${number} is already closed.`)
  else
    actor(args, io)('gh', [
      'issue',
      'close',
      String(number),
      '--repo',
      config.github.repository,
      '--reason',
      'completed',
      '--comment',
      closeComment(args.learning),
    ])
  moveCard(io, { issueUrl: issue.url, column: 'Done', args, config })
  // After the merge, so the coordinator's main folder sees it (ADR-0081).
  syncMaster(io, { args, config })
}
