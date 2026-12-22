// The verification list a check prints: the issue's "Work log", or the PR's "Progress" comment.
import * as work from '../github-cli/github-cli.mjs'

const WORK_LOG_HEADING = /^\s*#{1,6}\s*Work log\s*$/

// The verification package lives in the issue's "Work log" (ADR-0092); until it exists,
// the PR's "Progress" comment is the closest thing.
// The latest trusted "Work log" comment of the issue, or undefined; `pnpm work pr` links it too.
export const findWorkLog = (issueComments, authors) =>
  (issueComments ?? []).findLast((c) => work.isHeadedBy(c, { heading: WORK_LOG_HEADING, authors }))

function verificationList({ issueComments, prComments, authors, work }) {
  const workLog = findWorkLog(issueComments, authors)
  if (workLog)
    return `From the "Work log" comment by ${work.commentAuthor(workLog)}:\n\n${workLog.body.trim()}`
  const progress = work.latestProgress(prComments, authors)
  if (progress) return `${work.progressSource(progress, 'the PR')}:\n\n${progress.body.trim()}`
  return 'No "Work log" or "Progress" comment with a verification list yet.'
}

export function printList(io, { number, branch, config }) {
  const repo = config.github.repository
  const [open] = work.ghJson(io, [
    'pr',
    'list',
    '--repo',
    repo,
    '--head',
    branch,
    '--state',
    'open',
    '--json',
    'number',
  ])
  const list = verificationList({
    issueComments: work.readComments(io, { repository: repo, number }),
    prComments: open ? work.readComments(io, { repository: repo, number: open.number }) : [],
    authors: work.trustedAuthors(config),
    work,
  })
  io.log(`\n${list}`)
}
