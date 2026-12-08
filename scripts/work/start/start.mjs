import { join } from 'node:path'
import { moveCard } from '../board/move-card.mjs'
import { hasLabel, sizeOf } from '../board/ticket-fields.mjs'
import { assertIdentity } from '../github/identity.mjs'
import { fetchRef, push, remoteOf } from '../github/push.mjs'
import {
  actor,
  PROGRESS_FILE,
  parentOf,
  readBranches,
  readComments,
  trustedAuthors,
  viewIssue,
} from '../github-cli.mjs'
import { trailers } from '../pr/pr.mjs'
import { readingBlock } from '../reading/reading.mjs'
import {
  findRefinement,
  namedPaths,
  pathspec,
  refinementAge,
  refinementDate,
} from '../refinement-age.mjs'
import { refHas } from '../resume/resume.mjs'
import { putOnBranch, ticketFolderState } from '../ticket-folder/ticket-folder.mjs'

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

// The exact commit, so the refinement check and the new branch see the same master.
function fetchMaster({ config, io, act }) {
  fetchRef({ ref: 'refs/heads/master', config, io, act })
  return io.run('git', ['rev-parse', 'origin/master']).trim()
}

// One `git log` record per commit: a "commit <sha> <date>" line, then the files it touches.
function masterCommitsSince({ since, paths, base, io }) {
  const log = io.run('git', [
    'log',
    `--since=${since.toISOString()}`,
    '--name-only',
    '--format=commit %H %cI',
    base,
    '--',
    ...paths.map(pathspec),
  ])
  const commits = []
  for (const line of log.split(/\r?\n/)) {
    const header = line.match(/^commit (\S+) (\S+)$/)
    if (header) commits.push({ sha: header[1], date: header[2], files: [] })
    else if (line.trim() && commits.length) commits.at(-1).files.push(line.trim())
  }
  return commits
}

// Returns the master commit it checked, or null when it fetched nothing.
function checkRefinement({ issue, args, config, io }) {
  const act = actor(args, io)
  const comments = readComments(io, { repository: config.github.repository, number: issue.number })
  const authors = trustedAuthors(config)
  const found = findRefinement(comments, authors)
  const paths = found ? namedPaths(issue.body) : []
  const base = paths.length ? fetchMaster({ config, io, act }) : null
  const laterCommits = base
    ? masterCommitsSince({ since: refinementDate(found), paths, base, io })
    : []
  const result = refinementAge({
    comments,
    trustedAuthors: authors,
    body: issue.body,
    laterCommits,
  })
  if (!(result.ok || (args.refinedOk && result.comment))) {
    const list = (lines) => lines.map((line) => `- ${line}`).join('\n')
    const goOn = result.comment
      ? `then run: pnpm work start ${issue.number} --refined-ok`
      : 'refine it first (docs/procedures/refinement.md)'
    throw new Error(
      `#${issue.number}: the refinement must be reviewed before starting.\n${list(result.reasons)}\n` +
        `Review:\n${list(result.check)}\nIf something changed, update the ticket and confirm with the person; ${goOn}.`,
    )
  }
  if (!args.refinedOk) return base
  const today = io.now().toISOString().slice(0, 10)
  const body = result.comment.body.replace(
    /^## Refinement(?: \(\d{4}-\d{2}-\d{2}\))?/,
    `## Refinement (${today})`,
  )
  act(
    'gh',
    [
      'api',
      '-X',
      'PATCH',
      `repos/${config.github.repository}/issues/comments/${result.comment.id}`,
      '-F',
      'body=@-',
    ],
    { input: body },
  )
  return base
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
  const parent = parentOf(io, { issue, config })
  const existing = readBranches(io).get(number)?.branch
  const branch = existing ?? branchName(issue)
  // The main folder stays as it is: the ticket is worked in the `ticket` folder (ADR-0081).
  const folder = ticketFolderState(io, { branch, config })
  // Never gh issue develop: GitHub closes an issue whose linked branch is merged, before the
  // observation window that closes a ticket (ADR-0020). `git branch`, never `switch -c`: it
  // creates the branch without checking it out here.
  // --no-track: the ticket branch must never pull from master; the person's push sets its upstream.
  if (existing) {
    if (!hasLocalBranch(io, branch)) {
      // The last fetched origin/<branch> may be old: the folder starts on the pushed code.
      fetchRef({ ref: `refs/heads/${branch}`, config, io, act })
      act('git', ['branch', '--no-track', branch, `origin/${branch}`])
    }
  } else {
    const ref = `refs/heads/${branch}`
    if (io.run('git', ['ls-remote', remoteOf(config), ref]).trim()) {
      fetchRef({ ref, config, io, act })
      act('git', ['branch', '--no-track', branch, `origin/${branch}`])
    } else {
      // Only a new branch: re-running start on a started ticket resumes it.
      const base = checkRefinement({ issue, args, config, io }) ?? fetchMaster({ config, io, act })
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
