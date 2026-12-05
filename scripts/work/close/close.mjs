import { moveCard } from '../board.mjs'
import { actor, assertIdentity, ghJson, ticketFromBranch, viewIssue } from '../github-cli.mjs'
import { syncMaster } from '../sync/sync.mjs'

export function closeComment(learning) {
  return ['Closed as completed by `pnpm work close`.', learning && `Proposed learning: ${learning}`]
    .filter(Boolean)
    .join('\n\n')
}

// The newest PR of the ticket's branch decides: a ticket with a PR closes only once it is merged.
// A ticket with no PR (closed by the person after a false alarm) closes as always.
function unmergedPr(io, { number, config }) {
  const prs = ghJson(io, [
    'pr',
    'list',
    '--repo',
    config.github.repository,
    '--state',
    'all',
    // shortcut: a ticket whose PR is older than the newest 200 reads as having none, raise the limit then.
    '--limit',
    '200',
    '--json',
    'number,state,url,headRefName',
  ]).filter((pr) => ticketFromBranch(pr.headRefName) === number)
  const latest = prs.sort((a, b) => b.number - a.number)[0]
  return latest && latest.state !== 'MERGED' ? latest : null
}

export function close(io, { args, config }) {
  assertIdentity(config, io)
  const [number] = args.numbers
  const issue = viewIssue(io, { number, fields: 'number,url,state', config })
  const act = actor(args, io)
  if (issue.state === 'CLOSED') {
    io.log(`#${number} is already closed.`)
    // The staging job closes tickets (ADR-0083): the learning must not be lost.
    if (args.learning)
      act('gh', [
        'issue',
        'comment',
        String(number),
        '--repo',
        config.github.repository,
        '--body',
        `Proposed learning: ${args.learning}`,
      ])
  } else {
    const pr = unmergedPr(io, { number, config })
    if (pr)
      throw new Error(
        `#${number} is not closed: its PR ${pr.url} is ${pr.state.toLowerCase()}, not merged. ` +
          'Merge it first; the staging job closes the ticket after its smoke.',
      )
    act('gh', [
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
  }
  moveCard(io, { issueUrl: issue.url, column: 'Done', args, config })
  // After the merge, so the coordinator's main folder sees it (ADR-0081).
  syncMaster(io, { args, config })
}
