import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hasLabel, moveCard, sizeOf } from '../board.mjs'
import {
  actor,
  assertIdentity,
  gitWithToken,
  PROGRESS_FILE,
  parentOf,
  push,
  readBranches,
  readComments,
  trustedAuthors,
  viewIssue,
} from '../github-cli.mjs'
import { trailers } from '../pr/pr.mjs'
import {
  findRefinement,
  namedPaths,
  pathspec,
  refinementAge,
  refinementDate,
} from '../refinement-age.mjs'
import { refHas } from '../resume/resume.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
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
      ? "implement the issue's checklist (docs/process/cycle.md)"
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

// The App works over HTTPS: origin is the person's SSH remote.
function remoteOf(config, io) {
  return io.env.GH_TOKEN ? `https://github.com/${config.github.repository}.git` : 'origin'
}

// Explicit refspecs: a narrowed remote.origin.fetch would leave origin/* stale.
function fetchRef({ ref, config, io, act }) {
  const refspec = `${ref}:${ref.replace('refs/heads/', 'refs/remotes/origin/')}`
  const fetchArgs = ['fetch', remoteOf(config, io), refspec]
  const token = io.env.GH_TOKEN
  return token ? gitWithToken(act, { gitArgs: fetchArgs, token }) : act('git', fetchArgs)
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
    now: io.now(),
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
  const current = io.run('git', ['branch', '--show-current']).trim()
  if (current !== branch) {
    if (io.run('git', ['status', '--porcelain']).trim())
      throw new Error('There are uncommitted changes: commit or stash them before starting.')
    // Never gh issue develop: GitHub closes an issue whose linked branch is merged, before the
    // observation window that closes a ticket (ADR-0020).
    if (existing) act('git', ['switch', branch])
    else {
      const ref = `refs/heads/${branch}`
      if (io.run('git', ['ls-remote', remoteOf(config, io), ref]).trim()) {
        fetchRef({ ref, config, io, act })
        act('git', ['switch', branch])
      } else {
        // Only a new branch: re-running start on a started ticket resumes it.
        const base =
          checkRefinement({ issue, args, config, io }) ?? fetchMaster({ config, io, act })
        // --no-track: the ticket branch must never pull from master; the person's push sets its upstream.
        act('git', ['switch', '--no-track', '-c', branch, base])
      }
    }
  }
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
    if (args.dryRun) io.log(`Would write ${PROGRESS_FILE}:\n${text}`)
    else io.writeFile(join(ROOT, PROGRESS_FILE), text)
    act('git', ['add', '--', PROGRESS_FILE])
    act('git', ['commit', '-m', `chore: start ticket ${number}\n\n${trailers(number, parent)}`])
  }
  moveCard(io, { issueUrl: issue.url, column: size === 'S' ? 'Build' : 'Define', args, config })
  push(io, { branch, args, config })
  io.log(`#${number} started on ${branch}.`)
}
