import { join } from 'node:path'
import { parse } from 'yaml'
import { mainFolder } from '../../workspace/workspace.mjs'
import { moveCard } from '../board/_shared/move-card.mjs'
import { closePrdOfLast } from '../board/prd-card/prd-card.mjs'
import { assertIdentity } from '../github/identity.mjs'
import { actor, ghJson, ticketFromBranch, viewIssue } from '../github-cli/github-cli.mjs'
import { carriesPrMore, PR_MORE } from '../parts/parts.mjs'
import { syncMaster } from '../sync/sync.mjs'

export function closeComment(learning) {
  return ['Closed as completed by `pnpm work close`.', learning && `Proposed learning: ${learning}`]
    .filter(Boolean)
    .join('\n\n')
}

const PR_LIMIT = 1000

// The newest PR of the ticket's branch decides: a ticket with a PR closes only once it is merged.
// A ticket with no PR (closed by the person after a false alarm) closes as always.
function unmergedPr(io, { number, config }) {
  const all = ghJson(io, [
    'pr',
    'list',
    '--repo',
    config.github.repository,
    '--state',
    'all',
    '--limit',
    String(PR_LIMIT),
    '--json',
    'number,state,url,headRefName',
  ])
  const prs = all.filter((pr) => ticketFromBranch(pr.headRefName) === number)
  // A full page with no PR of the ticket may have cut it off: not knowing is not "no PR".
  if (!prs.length && all.length >= PR_LIMIT)
    throw new Error(
      `#${number} is not closed: its PR is not among the newest ${PR_LIMIT}, so its state cannot be checked.`,
    )
  const latest = prs.sort((a, b) => b.number - a.number)[0]
  return latest && latest.state !== 'MERGED' ? latest : null
}

// The last PR loses pr:more before it merges, so any open PR of the ticket's branch in this
// repository (not a fork's), newest or not, keeps the ticket open. A failed read throws.
function openPr(io, { number, config }) {
  const open = ghJson(io, [
    'pr',
    'list',
    '--repo',
    config.github.repository,
    '--state',
    'open',
    '--limit',
    String(PR_LIMIT),
    '--json',
    'number,state,url,headRefName,isCrossRepository',
  ])
  const own = open.find(
    (pr) =>
      pr.state === 'OPEN' && !pr.isCrossRepository && ticketFromBranch(pr.headRefName) === number,
  )
  if (!own && open.length >= PR_LIMIT)
    throw new Error(
      `#${number} is not closed: over ${PR_LIMIT} PRs are open, so its open PRs cannot be checked.`,
    )
  return own ?? null
}

function commentLearning(act, { number, learning, config }) {
  if (!learning) return
  act('gh', [
    'issue',
    'comment',
    String(number),
    '--repo',
    config.github.repository,
    '--body',
    `Proposed learning: ${learning}`,
  ])
}

// One PR of several has merged: the ticket, its card and its PRD stay as they are until the last PR.
function keepOpen(io, { number, act, args, config }) {
  io.log(
    `#${number} is not closed: it carries ${PR_MORE}, so the last PR is missing. ` +
      `pnpm work resume ${number} starts the next PR; the last one is opened without --part.`,
  )
  commentLearning(act, { number, learning: args.learning, config })
  syncMaster(io, { args, config })
}

export function close(io, { args, config }) {
  assertIdentity(config, io)
  const [number] = args.numbers
  const issue = viewIssue(io, { number, fields: 'number,url,state,body,labels', config })
  const act = actor(args, io)
  if (issue.state === 'CLOSED') {
    io.log(`#${number} is already closed.`)
    // The staging job closes tickets (ADR-0092): the learning must not be lost.
    commentLearning(act, { number, learning: args.learning, config })
  } else {
    const pr = unmergedPr(io, { number, config })
    if (pr)
      throw new Error(
        `#${number} is not closed: its PR ${pr.url} is ${pr.state.toLowerCase()}, not merged. ` +
          'Merge it first; the staging job closes the ticket after its smoke.',
      )
    const open = openPr(io, { number, config })
    if (open)
      throw new Error(
        `#${number} is not closed: its PR ${open.url} is open, not merged. ` +
          'Merge it first; the staging job closes the ticket after its smoke.',
      )
    if (carriesPrMore(issue.labels)) return keepOpen(io, { number, act, args, config })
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
  // After the merge, so the main folder sees it (ADR-0093); before the PRD, so it is decided with the
  // project.yaml the merge left (ticket 514: a merge that made PRD #508 permanent got it closed).
  const synced = syncMaster(io, { args, config })
  if (!synced)
    io.warn("The PRD is decided with the project.yaml read when close started, not master's.")
  // Ticket 417: the last open ticket of a PRD closes it.
  closePrdOfLast(io, { issue, args, config: synced ? mainConfig(io, config) : config })
}

// The main folder's project.yaml once master is up to date; the loaded one if it cannot be read.
function mainConfig(io, config) {
  try {
    const text = io.readFile(join(mainFolder(io), 'project.yaml'))
    return text ? parse(text) : config
  } catch {
    return config
  }
}
