import { join } from 'node:path'
import { moveCard } from '../board/move-card.mjs'
import { hasCard, startPrd } from '../board/prd-card.mjs'
import { hasLabel, sizeOf } from '../board/ticket-fields.mjs'
import { assertIdentity } from '../github/identity.mjs'
import { fetchRef, push, remoteOf } from '../github/push.mjs'
import {
  actor,
  isProgressOf,
  PROGRESS_FILE,
  parentOf,
  prdKey,
  readBranches,
  viewIssue,
  WORK_FILES,
} from '../github-cli.mjs'
import { chooseFolder, readFolders } from '../lanes/lanes.mjs'
import { readingBlock } from '../reading/reading.mjs'
import { refHas } from '../resume/resume.mjs'
import {
  folderOnBranch,
  putOnBranch,
  runFolder,
  shareLocalSettings,
  ticketFolderState,
} from '../ticket-folder/ticket-folder.mjs'

import { checkLane, checkOrder } from './order-check.mjs'
import { checkRefinement, fetchMaster } from './refinement-check.mjs'

const SLUG_MAX = 40

export function slugify(title) {
  const slug = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const short = slug.length <= SLUG_MAX ? slug : slug.slice(0, SLUG_MAX + 1).replace(/-[^-]*$/, '')
  return short.slice(0, SLUG_MAX) || 'ticket'
}

export function branchName(issue) {
  const prefix = hasLabel(issue, 'type:bug') ? 'bugfix' : 'feature'
  return `${prefix}/${issue.number}-${slugify(issue.title)}`
}

export function progressText({ number, slug, branch, parent, size, updated }) {
  const step = size === 'S' ? 'Build › Implement' : 'Define › Discover'
  const next =
    size === 'S'
      ? "if the Refinement says it touches the UI, design UI and wait for the person's approval (stop 6), then implement the issue's checklist (docs/process/cycle.md)"
      : 'Discover: research the intent, then Specify (docs/process/cycle.md)'
  return `# Progress

${parent ? `PRD #${parent} · ` : ''}Ticket #${number} ${slug} · Branch: ${branch}
Step: ${step}
Done in this step: —
In progress: —
Next: ${next}
Waiting for human: —
Open questions: —
Updated: ${updated}
`
}

export function start(io, { args, config }) {
  assertIdentity(config, io)
  const [number] = args.numbers
  const act = actor(args, io)
  const issue = viewIssue(io, { number, fields: 'number,title,url,labels,body,state', config })
  if (issue.state !== 'OPEN') throw new Error(`#${number} is closed.`)
  const size = sizeOf(issue.labels)
  if (size === '?')
    throw new Error(
      config.work?.noCustomers
        ? `#${number} has no size: label: refine it first; in the no-customers mode the agent sets the size when refining (docs/procedures/refinement.md).`
        : `#${number} has no size: label: refine it first; the person confirms size:S, size:M or size:L (ADR-0092, docs/procedures/refinement.md).`,
    )
  const existing = readBranches(io).get(number)?.branch
  const branch = existing ?? branchName(issue)
  const ref = `refs/heads/${branch}`
  const pushed = !existing && Boolean(io.run('git', ['ls-remote', remoteOf(config), ref]).trim())
  let parent
  if (existing || pushed) parent = parentOf(io, { issue, config })
  else
    try {
      // Only a new branch: re-running start on a started ticket resumes it, so only here a failed
      // parent read refuses the order check.
      parent = parentOf(io, { issue, config, strict: true })
    } catch (error) {
      throw new Error(`Refused: the order of #${number} cannot be checked: ${error.message}`)
    }
  // A started ticket that enters a folder still passes the lane limit: there the parent is read
  // strictly, since a failed read must not put it in the product lane.
  const laneParent =
    existing || pushed ? () => parentOf(io, { issue, config, strict: true }) : parent
  // The main folder stays as it is: the ticket is worked in a ticket folder (ADR-0093).
  const folder = ticketFolderState(io, {
    branch,
    folder: chooseSlot(io, { number, parent: laneParent, branch, config }),
  })
  // Never gh issue develop: GitHub closes an issue whose linked branch is merged, before the
  // observation window that closes a ticket (ADR-0092). `git branch`, never `switch -c`: it
  // creates the branch without checking it out here.
  // --no-track: the ticket branch must never pull from master; the person's push sets its upstream.
  if (existing || pushed) {
    if (pushed || !hasLocalBranch(io, branch)) {
      // The last fetched origin/<branch> may be old: the folder starts on the pushed code.
      fetchRef({ ref, config, io, act })
      act('git', ['branch', '--no-track', branch, `origin/${branch}`])
    }
  } else {
    const commentOrder = checkOrder(io, { number, parent, args, config, act })
    const base = checkRefinement({ issue, args, config, io }) ?? fetchMaster({ config, io, act })
    commentOrder()
    act('git', ['branch', '--no-track', branch, base])
  }
  // .work/ is git-ignored (plan of 2026-12-19): it lives only in the ticket folder, never in a commit.
  // Whose it is is read before the switch, which may bring an older branch's versioned progress.
  const path = join(folder.dir, PROGRESS_FILE)
  const before = io.exists(path) ? io.readFile(path) : null
  putOnBranch(folder, { branch, act })
  // pnpm work commit reads the PRD trailer from here and never from GitHub.
  if (parent) act('git', ['config', prdKey(branch), String(parent)])
  shareLocalSettings(io, { dir: folder.dir, dryRun: args.dryRun })
  // What an earlier ticket left in the folder is not this ticket's; what the branch versions stays.
  if (before !== null && !isProgressOf(before, number) && !args.dryRun)
    for (const file of WORK_FILES)
      if (!refHas(io, { branch, file })) io.remove?.(join(folder.dir, file))
  const kept = io.exists(path) ? io.readFile(path) : null
  if (isProgressOf(kept, number)) io.log(`${PROGRESS_FILE} of #${number} is already in the folder.`)
  else if (refHas(io, { branch, file: PROGRESS_FILE }))
    io.log(`${PROGRESS_FILE} is already on ${branch}.`)
  else {
    const text = progressText({
      number,
      slug: branch.replace(/^[a-z]+\/\d+-/, ''),
      branch,
      parent,
      size,
      updated: io.now().toISOString().slice(0, 16).replace('T', ' '),
    })
    if (args.dryRun) io.log(`Would write ${path}:\n${text}`)
    else io.writeFile(path, text)
  }
  moveCard(io, { issueUrl: issue.url, column: size === 'S' ? 'Build' : 'Define', args, config })
  // Ticket 417: the PRD's card follows its first ticket into Build.
  if (hasCard(parent, config)) startPrd(io, { prd: parent, args, config })
  push(io, { branch, args, config })
  io.log(
    `#${number} started on ${branch} in the ticket folder ${folder.name} (${folder.dir}): open its session there.`,
  )
  io.log(readingBlock(io, { labels: issue.labels, dir: folder.dir }))
}

// The folder already on the branch; else, a ticket not yet in any folder passes the lane limit
// and takes the folder the command runs from when it is free, else the first free one.
function chooseSlot(io, { number, parent, branch, config }) {
  const on = folderOnBranch(io, { branch, config })
  if (on) return on
  const folders = readFolders(io, { config })
  checkLane(io, { number, parent, folders, config })
  return chooseFolder(folders, { branch, from: runFolder(io) })
}

// readBranches merges local and origin/ refs; `git branch` needs to know if the local one exists.
function hasLocalBranch(io, branch) {
  return io
    .run('git', ['for-each-ref', '--format=%(refname:short)', `refs/heads/${branch}`])
    .split(/\r?\n/)
    .includes(branch)
}
