import { fetchRef } from '../github/push.mjs'
import { actor, readComments, trustedAuthors } from '../github-cli/github-cli.mjs'
import {
  findRefinement,
  namedPaths,
  pathspec,
  refinementAge,
  refinementDate,
} from '../refinement-age/refinement-age.mjs'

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
  if (!result.comment)
    throw new Error(
      `#${issue.number}: ${result.reasons.join(' ')}\nRefine it first (docs/procedures/refinement.md).`,
    )
  if (!result.ok)
    io.warn(
      `#${issue.number}: master changed after the refinement, starting anyway:\n` +
        `${result.reasons.map((line) => `- ${line}`).join('\n')}\n` +
        'Check that the issue still matches those files.',
    )
  return base
}
