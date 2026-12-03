import { moveCard } from '../board.mjs'
import { actor, assertIdentity, viewIssue } from '../github-cli.mjs'

export function closeComment(learning) {
  return ['Closed as completed by `pnpm work close`.', learning && `Proposed learning: ${learning}`]
    .filter(Boolean)
    .join('\n\n')
}

export function close(args, config, io) {
  assertIdentity(config, io)
  const [number] = args.numbers
  const issue = viewIssue(number, 'number,url,state', config, io)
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
  moveCard(issue.url, 'Done', args, config, io)
}
