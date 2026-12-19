import { join } from 'node:path'
import { activeTickets, buildTicket, collect, ensureIssue, statusLine } from '../board.mjs'
import { gitWithToken, remoteOf } from '../github/push.mjs'
import { actor, ghJson, PROGRESS_FILE, tryRun } from '../github-cli.mjs'
import { chooseFolder, readFolders } from '../lanes/lanes.mjs'
import { carriesPrMore } from '../parts/parts.mjs'
import { readingBlock } from '../reading/reading.mjs'
import {
  folderOnBranch,
  putOnBranch,
  runFolder,
  shareLocalSettings,
  ticketFolderState,
} from '../ticket-folder/ticket-folder.mjs'
import { parseIssueNumber } from '../work-args.mjs'
import { readFolderProgress } from './folder-progress.mjs'

export function refHas(io, { branch, file }) {
  return [branch, `origin/${branch}`].some(
    (ref) => tryRun(io, { command: 'git', args: ['cat-file', '-e', `${ref}:${file}`] }) !== null,
  )
}

export function resumeSummary(ticket, extraFiles) {
  const where = ticket.progressSource ?? PROGRESS_FILE
  const progress = ticket.progress
    ? ticket.progress
        .trim()
        .split(/\r?\n/)
        .map((line) => `   ${line}`)
        .join('\n')
    : '   (none found)'
  return [
    'Reading order (docs/procedures/progress.md):',
    '1. AGENTS.md',
    `2. ${where}:`,
    progress,
    `3. Issue #${ticket.number} ${ticket.title}: ${ticket.url}`,
    `4. ${extraFiles.length ? extraFiles.join(', ') : 'No .work/tasks.md or .work/plan.md on the branch'}`,
    '',
    `Continue from Next: ${ticket.next ?? '—'}`,
  ].join('\n')
}

const TEMPORARIES = ['.work/PROGRESS.md', '.work/tasks.md', '.work/plan.md']

// `pnpm work pr` removes .work/ in this commit before pushing (scripts/work/pr).
const removalMessage = (number) => `chore: remove ticket ${number} temporaries before the PR`

// The ticket carries `pr:more` and the last PR of its branch (not a fork's) merged: the next PR
// starts on a branch GitHub deleted at the merge. Anything else resumes as always.
function lastPrMerged(io, { branch, config }) {
  const prs = ghJson(io, [
    'pr',
    'list',
    '--repo',
    config.github.repository,
    '--head',
    branch,
    '--state',
    'all',
    '--limit',
    '20',
    '--json',
    'number,state,headRefOid,isCrossRepository',
  ]).filter((p) => !p.isCrossRepository)
  return prs[0]?.state === 'MERGED' ? prs[0] : null
}

const git = (io, args) => tryRun(io, { command: 'git', args })?.trim() || null

// startNextPr already ran: the local branch has commits and the merged PR's head is not among them
// (the merge was a squash and the branch was rebuilt on master). Unmerged work on top of the merged
// head, or the branch still at it, is the first preparation.
function isPrepared(io, { branch, merged }) {
  const tip = git(io, ['rev-parse', `refs/heads/${branch}`])
  if (!tip || tip === merged.headRefOid) return false
  return (
    tryRun(io, {
      command: 'git',
      args: ['merge-base', '--is-ancestor', merged.headRefOid, `refs/heads/${branch}`],
    }) === null
  )
}

/**
 * Puts the ticket branch back on origin/master and restores .work/ from the commit before its
 * removal. Refuses, changing nothing, while the branch is still on origin, when the local branch
 * holds more than the merged PR, or when the folder has uncommitted changes.
 * Returns { restored: the .work files back, removal }.
 */
function startNextPr(io, { number, branch, folder, merged, args, config }) {
  const act = actor(args, io)
  // Over HTTPS with the App token, as push does: origin is the person's SSH remote (note 553).
  const gitArgs = ['fetch', '--prune', remoteOf(config), '+refs/heads/*:refs/remotes/origin/*']
  gitWithToken(act, { gitArgs, token: io.env.GH_TOKEN })
  if (git(io, ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}`]))
    throw new Error(
      `${branch} is still on origin: the last PR merged but the branch was not deleted. Delete it on GitHub (or finish the work there); resume never resets over remote work.`,
    )
  if (
    folder.current !== null &&
    io.run('git', ['-C', folder.dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  )
    throw new Error(
      `The ticket folder ${folder.name} (${folder.dir}) has uncommitted changes: commit or stash them before the next PR of #${number}.`,
    )
  if (git(io, ['rev-parse', `refs/heads/${branch}`]) !== merged.headRefOid)
    throw new Error(
      `${branch} is not at the head of its merged PR #${merged.number}: it holds commits that were not merged. Look at it before the next PR (git log origin/master..${branch}).`,
    )
  const removal = git(io, [
    'log',
    '-1',
    '--format=%H',
    '--fixed-strings',
    '--grep',
    removalMessage(number),
    `refs/heads/${branch}`,
  ])
  const restored = removal
    ? TEMPORARIES.filter(
        (file) =>
          tryRun(io, { command: 'git', args: ['cat-file', '-e', `${removal}^:${file}`] }) !== null,
      )
    : []
  if (folder.current === null) {
    act('git', ['worktree', 'prune'])
    act('git', ['worktree', 'add', '--no-track', '-B', branch, folder.dir, 'origin/master'])
  } else act('git', ['-C', folder.dir, 'switch', '--no-track', '-C', branch, 'origin/master'])
  if (restored.length) act('git', ['-C', folder.dir, 'checkout', `${removal}^`, '--', '.work'])
  io.log(
    `The last PR of #${number} merged and the ticket carries pr:more: ${branch} is now on origin/master in ${folder.dir}` +
      (restored.length
        ? `, with ${restored.join(', ')} restored (staged) from the commit before their removal.`
        : '; no commit removing .work/ found, so nothing was restored.'),
  )
  return { restored, removal }
}

export async function resume(io, { args, config }) {
  const data = collect(config, io)
  let [number] = args.numbers
  if (!number) {
    const tickets = activeTickets(data)
    if (!tickets.length) return io.log('Nothing in progress to resume.')
    io.log(tickets.map(statusLine).join('\n'))
    if (!io.isInteractive) return io.log('\nRun: pnpm work resume <n>')
    number = parseIssueNumber(await io.prompt('Ticket to resume: '))
  }
  ensureIssue(io, { number, data })
  const ticket = buildTicket(number, data)
  if (!ticket.branch) throw new Error(`#${number} has no branch yet: pnpm work start ${number}`)
  // A ticket folder goes on the branch, never the current one (ADR-0093): the one already on it, else
  // the free one it runs from, else the first free one. The lane is never checked: the ticket is
  // started. Checked also when the current folder is on it: that may be the main folder, which must
  // go back to master.
  const branch = ticket.branch
  const labels = data.issues.find((issue) => issue.number === number)?.labels
  const lastMerged =
    !ticket.pr && carriesPrMore(labels) ? lastPrMerged(io, { branch, config }) : null
  // A second resume finds the branch already rebuilt on master: resume it as always.
  const merged = lastMerged && !isPrepared(io, { branch, merged: lastMerged }) ? lastMerged : null
  const slot =
    folderOnBranch(io, { branch, config }) ??
    chooseFolder(readFolders(io, { config }), { branch, from: runFolder(io) })
  const folder = ticketFolderState(io, { branch, folder: slot })
  let next = null
  if (merged) {
    next = startNextPr(io, { number, branch, folder, merged, args, config })
    putOnBranch({ dir: folder.dir, current: branch }, { branch, act: actor(args, io) })
    // The branch now holds .work/ only staged: read what it said before the removal.
    const text = next.removal ? git(io, ['show', `${next.removal}^:${PROGRESS_FILE}`]) : null
    if (text) {
      data.branches.set(number, { branch, progress: text })
      Object.assign(ticket, buildTicket(number, data))
    }
  } else if (folder.current !== branch) {
    putOnBranch(folder, { branch, act: actor(args, io) })
    io.log(
      `The ticket folder ${folder.name} (${folder.dir}) is on ${branch}: open the session there.`,
    )
  }
  shareLocalSettings(io, { dir: folder.dir, dryRun: args.dryRun })
  const isOwn = readFolderProgress(io, { ticket, number, dir: folder.dir })
  const inFolder = (file) => isOwn && io.exists(join(folder.dir, file))
  const extraFiles = ['.work/tasks.md', '.work/plan.md'].filter(
    (file) =>
      inFolder(file) ||
      (next ? next.restored.includes(file) : refHas(io, { branch: ticket.branch, file })),
  )
  io.log(
    `${resumeSummary(ticket, extraFiles)}\n\n${readingBlock(io, { labels, dir: folder.dir, hasPr: Boolean(ticket.pr) })}`,
  )
}
