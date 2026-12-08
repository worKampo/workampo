import { boardFix } from './github/identity.mjs'
import {
  ghJson,
  latestProgress,
  PROGRESS_FILE,
  progressSource,
  readBranches,
  readComments,
  ticketFromBranch,
  trustedAuthors,
} from './github-cli.mjs'

const ACTIVE_COLUMNS = ['Define', 'Build', 'Review']
const EMPTY_VALUES = ['', '—', '-']

// "Key: value" lines of .work/PROGRESS.md or a "Progress" comment, keyed in lower case.
export function parseProgress(text) {
  const fields = {}
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z][A-Za-z ]*):\s*(.*)$/)
    if (match) fields[match[1].toLowerCase()] = match[2].trim()
  }
  return fields
}

export function nextStep(progressText) {
  return progressText ? (parseProgress(progressText).next ?? null) : null
}

export function isSet(value) {
  return value != null && !EMPTY_VALUES.includes(String(value).trim())
}

export function taskCounts(body = '') {
  const boxes = [...body.matchAll(/^\s*[-*] \[([ xX])\]/gm)]
  return { done: boxes.filter((box) => box[1] !== ' ').length, total: boxes.length }
}

export function sizeOf(labels = []) {
  const label = labels.map((l) => l.name).find((name) => name.startsWith('size:'))
  return label ? label.slice('size:'.length) : '?'
}

export const hasLabel = (issue, name) => (issue.labels ?? []).some((label) => label.name === name)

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

export function ciSummary(rollup = []) {
  if (!rollup.length) return 'no checks'
  const failed = [
    'FAILURE',
    'ERROR',
    'CANCELLED',
    'TIMED_OUT',
    'ACTION_REQUIRED',
    'STARTUP_FAILURE',
  ]
  if (rollup.some((check) => failed.includes(check.conclusion ?? check.state))) return 'failing'
  const pending = rollup.some((check) =>
    check.state ? ['PENDING', 'EXPECTED'].includes(check.state) : check.status !== 'COMPLETED',
  )
  return pending ? 'pending' : 'passing'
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

// Workflows close tickets with github.token, which cannot edit an organization board: the card
// moves with BOARD_TOKEN, a token of the board-only App, when the job has one (ADR-0069).
function boardIo(io) {
  const token = io.env?.BOARD_TOKEN
  if (!token) return io
  const env = { ...io.env, GH_TOKEN: token }
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  return { ...io, run: (command, args, options) => io.run(command, args, { ...options, env }) }
}

// True when the card moved; false when the board could not be updated (a warning says how to fix it).
// A column that is not an option of Status warns, or is a refusal when `strict` (pnpm work board move).
export function moveCard(io, { issueUrl, column, args, config, strict = false }) {
  if (args.dryRun) {
    io.log(`Would move the board card to ${column}.`)
    return false
  }
  const project = config.github.board.match(/\/projects\/(\d+)/)[1]
  const owner = ['--owner', config.github.organization, '--format', 'json']
  const board = boardIo(io)
  const notUpdated = () => {
    io.warn(
      `Board not updated (${boardFix(io.env)}). Set the card to ${column} by hand: ${config.github.board}`,
    )
    return false
  }
  let projectId
  let status
  try {
    projectId = ghJson(board, ['project', 'view', project, ...owner]).id
    status = ghJson(board, ['project', 'field-list', project, ...owner]).fields.find(
      (field) => field.name === 'Status',
    )
    if (!status) return notUpdated()
  } catch {
    return notUpdated()
  }
  const option = status.options.find((o) => o.name === column)
  if (!option) {
    const columns = status.options.map((o) => o.name).join(', ')
    if (strict) throw new Error(`Refused:\n- "${column}" is not a column of the board: ${columns}`)
    io.warn(`Board not updated: "${column}" is not a column of the board (${columns}).`)
    return false
  }
  try {
    // item-add returns the existing item when the issue is already on the board.
    const item = ghJson(board, ['project', 'item-add', project, ...owner, '--url', issueUrl])
    board.run('gh', [
      'project',
      'item-edit',
      '--id',
      item.id,
      '--project-id',
      projectId,
      '--field-id',
      status.id,
      '--single-select-option-id',
      option.id,
    ])
    io.log(`Board card moved to ${column}.`)
    return true
  } catch {
    return notUpdated()
  }
}
