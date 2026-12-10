import { join } from 'node:path'
import { moveCard } from '../board/move-card.mjs'
import { hasLabel, sizeOf } from '../board/ticket-fields.mjs'
import { assertIdentity } from '../github/identity.mjs'
import { fetchRef, push, remoteOf } from '../github/push.mjs'
import { actor, PROGRESS_FILE, parentOf, readBranches, viewIssue } from '../github-cli.mjs'
import { trailers } from '../pr/pr-text.mjs'
import { readingBlock } from '../reading/reading.mjs'
import { refHas } from '../resume/resume.mjs'
import { putOnBranch, ticketFolderState } from '../ticket-folder/ticket-folder.mjs'

import { checkOrder } from './order-check.mjs'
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
      `#${number} has no size: label: the person confirms size:S, size:M or size:L first (ADR-0052).`,
    )
  let parent
  const existing = readBranches(io).get(number)?.branch
  const branch = existing ?? branchName(issue)
  // The main folder stays as it is: the ticket is worked in the `ticket` folder (ADR-0081).
  const folder = ticketFolderState(io, { branch, config })
  // Never gh issue develop: GitHub closes an issue whose linked branch is merged, before the
  // observation window that closes a ticket (ADR-0020). `git branch`, never `switch -c`: it
  // creates the branch without checking it out here.
  // --no-track: the ticket branch must never pull from master; the person's push sets its upstream.
  if (existing) {
    parent = parentOf(io, { issue, config })
    if (!hasLocalBranch(io, branch)) {
      // The last fetched origin/<branch> may be old: the folder starts on the pushed code.
      fetchRef({ ref: `refs/heads/${branch}`, config, io, act })
      act('git', ['branch', '--no-track', branch, `origin/${branch}`])
    }
  } else {
    const ref = `refs/heads/${branch}`
    if (io.run('git', ['ls-remote', remoteOf(config), ref]).trim()) {
      parent = parentOf(io, { issue, config })
      fetchRef({ ref, config, io, act })
      act('git', ['branch', '--no-track', branch, `origin/${branch}`])
    } else {
      // Only a new branch: re-running start on a started ticket resumes it, so only here a failed
      // parent read refuses.
      try {
        parent = parentOf(io, { issue, config, strict: true })
      } catch (error) {
        throw new Error(`Refused: the order of #${number} cannot be checked: ${error.message}`)
      }
      const commentOrder = checkOrder(io, { number, parent, args, config, act })
      const base = checkRefinement({ issue, args, config, io }) ?? fetchMaster({ config, io, act })
      commentOrder()
      act('git', ['branch', '--no-track', branch, base])
    }
  }
  putOnBranch(folder, { branch, act })
  if (refHas(io, { branch, file: PROGRESS_FILE }))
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
    const path = join(folder.dir, PROGRESS_FILE)
    if (args.dryRun) io.log(`Would write ${path}:\n${text}`)
    else io.writeFile(path, text)
    act('git', ['-C', folder.dir, 'add', '--', PROGRESS_FILE])
    act('git', [
      '-C',
      folder.dir,
      'commit',
      '-m',
      `chore: start ticket ${number}\n\n${trailers(number, parent)}`,
    ])
  }
  moveCard(io, { issueUrl: issue.url, column: size === 'S' ? 'Build' : 'Define', args, config })
  push(io, { branch, args, config })
  io.log(
    `#${number} started on ${branch} in the ticket folder ${folder.dir}: open its session there.`,
  )
  io.log(readingBlock(io, { labels: issue.labels, dir: folder.dir }))
}

// readBranches merges local and origin/ refs; `git branch` needs to know if the local one exists.
function hasLocalBranch(io, branch) {
  return io
    .run('git', ['for-each-ref', '--format=%(refname:short)', `refs/heads/${branch}`])
    .split(/\r?\n/)
    .includes(branch)
}
