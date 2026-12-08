import { fetchRef } from '../github/push.mjs'
import { actor, readComments, trustedAuthors } from '../github-cli.mjs'
import {
  findRefinement,
  namedPaths,
  pathspec,
  refinementAge,
  refinementDate,
} from '../refinement-age.mjs'

// The exact commit, so the refinement check and the new branch see the same master.
export function fetchMaster({ config, io, act }) {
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
export function checkRefinement({ issue, args, config, io }) {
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
