// A ticket delivered in several PRs carries the issue label `pr:more` until its last PR: while it
// does, nothing closes the ticket, moves its card to Done or closes its PRD, and its living specs
// keep `@wip(#n)`.
import { ticketFromBranch } from '../github-cli/github-cli.mjs'

export const PR_MORE = 'pr:more'

// Labels as `gh issue view --json labels` and the issues REST endpoint give them ({ name }), or as
// plain names. Anything else is no label: a missing or malformed list never reads as `pr:more`.
const labelName = (label) => (typeof label === 'string' ? label : label?.name)

export function carriesPrMore(labels) {
  return Array.isArray(labels) && labels.some((label) => labelName(label) === PR_MORE)
}

// The repository's open PRs, every page, one `{ number, url, ref, repo }` per line, from the REST
// endpoint: the PRs of a public repository read with any token.
export const openPrsArgs = (repository) => [
  'api',
  `repos/${repository}/pulls?state=open&per_page=100`,
  '--paginate',
  '--jq',
  '.[] | {number, url: .html_url, ref: .head.ref, repo: .head.repo.full_name}',
]

// The open PR whose head is a branch of ticket `number` in the repository itself (a fork's branch is
// not the ticket's), from what openPrsArgs prints; null when there is none.
export function openPrOf(output, { number, repository }) {
  const own = (repo) => typeof repo === 'string' && repo.toLowerCase() === repository.toLowerCase()
  return (
    output
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .find((pr) => own(pr.repo) && ticketFromBranch(pr.ref) === number) ?? null
  )
}

// The last PR is prepared (pr:more removed) before it merges, so the label alone does not say the
// ticket is done: while a PR of its branch is open nothing closes it. ghRun(args) runs gh and gives
// its output; a failed read throws, so nothing is closed on a guess.
export function readOpenPr(ghRun, { number, repository }) {
  return openPrOf(ghRun(openPrsArgs(repository)), { number, repository })
}
