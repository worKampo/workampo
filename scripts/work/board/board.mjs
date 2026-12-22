import { boardFix } from '../github/identity.mjs'
import {
  ghJson,
  latestProgress,
  PROGRESS_FILE,
  progressSource,
  readBranches,
  readComments,
  ticketFromBranch,
  trustedAuthors,
} from '../github-cli/github-cli.mjs'
import { ciSummary, parseProgress, sizeOf, taskCounts } from './board.ticket-fields.mjs'

const ACTIVE_COLUMNS = ['Define', 'Build', 'Review']

// gh names a custom field's JSON key after the field ("Espera a" → "espera a").
export function boardField(item, name) {
  const normalize = (text) => text.toLowerCase().replace(/[^a-z]/g, '')
  const key = Object.keys(item).find((k) => normalize(k) === normalize(name))
  return key ? item[key] : null
}

function boardIssueNumber(item, repository) {
  const content = item.content ?? {}
  if (content.type !== 'Issue') return null
  if (content.repository && content.repository !== repository) return null
  return content.number ?? null
}

// Progress lives in the PR comment once there is a PR, before that in .work/PROGRESS.md on the branch,
// and in issue comments after the merge or on a PRD (docs/procedures/progress.md).
export function buildTicket(number, data) {
  const issue = data.issues.find((i) => i.number === number)
  const pr = data.prs.find((p) => ticketFromBranch(p.headRefName) === number)
  const branch = data.branches.get(number)
  const item = data.board?.find((i) => boardIssueNumber(i, data.repository) === number)
  const prComment = pr && latestProgress(pr.comments, data.authors)
  const issueComment = latestProgress(issue?.comments, data.authors)
  let [progressText, source] = [null, null]
  if (prComment)
    [progressText, source] = [prComment.body, progressSource(prComment, `PR #${pr.number}`)]
  else if (branch?.progress) [progressText, source] = [branch.progress, PROGRESS_FILE]
  else if (issueComment)
    [progressText, source] = [issueComment.body, progressSource(issueComment, `issue #${number}`)]
  const progress = progressText ? parseProgress(progressText) : {}
  return {
    number,
    title: issue?.title ?? '',
    url: issue?.url ?? '',
    size: sizeOf(issue?.labels),
    column: item ? boardField(item, 'Status') : null,
    waitingOn: item ? boardField(item, 'Espera a') : null,
    step: progress.step ?? null,
    next: progress.next ?? null,
    waitingForHuman: progress['waiting for human'] ?? null,
    openQuestions: progress['open questions'] ?? null,
    ...taskCounts(issue?.body),
    branch: pr?.headRefName ?? branch?.branch ?? null,
    pr: pr
      ? { number: pr.number, url: pr.url, isDraft: pr.isDraft, ci: ciSummary(pr.statusCheckRollup) }
      : null,
    progress: progressText,
    progressSource: source,
  }
}

// Without the board, branches with a ticket number stand in for the Define and Build columns.
function activeNumbers(data) {
  const numbers = new Set(data.prs.map((pr) => ticketFromBranch(pr.headRefName)))
  if (data.board) {
    for (const item of data.board)
      if (ACTIVE_COLUMNS.includes(boardField(item, 'Status')))
        numbers.add(boardIssueNumber(item, data.repository))
  } else for (const number of data.branches.keys()) numbers.add(number)
  return [...numbers]
    .filter((n) => data.issues.some((issue) => issue.number === n))
    .sort((a, b) => a - b)
}

export const activeTickets = (data) => activeNumbers(data).map((n) => buildTicket(n, data))

// Comments cost one request each, so only the tickets in progress (and a ticket asked for by number)
// get theirs: the issue's and its PR's. A read item keeps its list; an unread one has none.
export function loadComments(io, { data, number }) {
  const issue = data.issues.find((i) => i.number === number)
  const pr = data.prs.find((p) => ticketFromBranch(p.headRefName) === number)
  for (const item of [issue, pr])
    if (item && !item.comments)
      item.comments = readComments(io, { repository: data.repository, number: item.number })
}

export function statusLine(ticket) {
  const step = ticket.step ?? ticket.column ?? 'no step recorded'
  return `#${ticket.number} ${ticket.size} · ${ticket.title} · ${step} · tasks ${ticket.done}/${ticket.total} · next: ${ticket.next ?? '—'}`
}

export function statusDetail(ticket, issueBody = '') {
  const tasks = issueBody.split(/\r?\n/).filter((line) => /^\s*[-*] \[[ xX]\]/.test(line))
  return [
    `#${ticket.number} ${ticket.title} (size ${ticket.size}${ticket.column ? `, ${ticket.column}` : ''})`,
    `Issue: ${ticket.url}`,
    `PR: ${ticket.pr ? `${ticket.pr.url}${ticket.pr.isDraft ? ' (draft)' : ''} · CI ${ticket.pr.ci}` : '—'}`,
    `Branch: ${ticket.branch ?? '—'}`,
    `Step: ${ticket.step ?? '—'}`,
    `Tasks ${ticket.done}/${ticket.total}${tasks.length ? `:\n${tasks.map((t) => `  ${t.trim()}`).join('\n')}` : ''}`,
    `Next: ${ticket.next ?? '—'}`,
    `Waiting for human: ${ticket.waitingForHuman ?? '—'}`,
    `Open questions: ${ticket.openQuestions ?? '—'}`,
  ].join('\n')
}

export function collect(config, io) {
  const repository = config.github.repository
  const issues = ghJson(io, [
    'issue',
    'list',
    '--repo',
    repository,
    '--state',
    'open',
    '--limit',
    '500',
    '--json',
    'number,title,url,labels,body',
  ])
  const prs = ghJson(io, [
    'pr',
    'list',
    '--repo',
    repository,
    '--state',
    'open',
    '--limit',
    '200',
    '--json',
    'number,title,url,headRefName,isDraft,reviews,statusCheckRollup',
  ])
  let board = null
  try {
    const projectNumber = config.github.board.match(/\/projects\/(\d+)/)[1]
    board = ghJson(io, [
      'project',
      'item-list',
      projectNumber,
      '--owner',
      config.github.organization,
      '--format',
      'json',
      '--limit',
      '500',
      // Closed issues stay on the board; the server drops them, which saves over a second.
      '--query',
      'is:open',
    ]).items
  } catch {
    io.warn(`Board not read (${boardFix(io.env)}); using issues, PRs and branches only.`)
  }
  const data = {
    repository,
    authors: trustedAuthors(config),
    issues,
    prs,
    board,
    branches: readBranches(io),
  }
  for (const number of activeNumbers(data)) loadComments(io, { data, number })
  return data
}

export function ensureIssue(io, { number, data }) {
  if (!data.issues.some((issue) => issue.number === number)) fetchIssue(io, { number, data })
  loadComments(io, { data, number })
}

function fetchIssue(io, { number, data }) {
  try {
    const issue = ghJson(io, [
      'issue',
      'view',
      String(number),
      '--repo',
      data.repository,
      '--json',
      'number,title,url,labels,body',
    ])
    data.issues.push(issue)
  } catch {
    throw new Error(`Issue #${number} not found in ${data.repository}.`)
  }
}
