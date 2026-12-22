// CodeRabbit's notices when it did not review a PR, read from its issue comments and from the
// title of its check run. Only visible lines are read (never its prompts for agents), and only
// digits and our own words leave this file, except an unknown notice: one line, cut like a title.
import { visibleLines } from '../../review/body/body.findings.mjs'
import { isCodeRabbit } from '../../review/review.reviewers.mjs'
import { MAX_FILES } from './limit.mjs'

const QUOTE_MAX = 160
const BOT = /Bot user detected|authored by a bot/i
const FILES = /Too many files|files? exceed(?:s|ed)? the limit|over the limit of/i
const LIMIT = /Review limit reached|Rate limit exceeded|Review rate limited/i
const MANUAL = /manual review required/i
const UNKNOWN = /Review skipped|Action not completed/i

const matches = (lines, pattern) => lines.some((line) => pattern.test(line))

// "in 41 minutes", "in 2 hours", "in 1 hour and 5 minutes": the wait in minutes, or null.
export function waitMinutes(lines) {
  for (const line of lines) {
    const found = line.match(/\bin (\d+) (hour|minute)s?(?: and (\d+) minutes?)?/i)
    if (!found) continue
    const [, n, unit, more] = found
    const minutes = unit.toLowerCase() === 'hour' ? Number(n) * 60 : Number(n)
    return more === undefined ? minutes : minutes + Number(more)
  }

  return null
}

// `YYYY-MM-DD HH:MM UTC` of a time plus minutes.
export function formatUntil(from, minutes) {
  const at = new Date(Date.parse(from) + minutes * 60_000)
  if (Number.isNaN(at.getTime())) return null

  return `${at.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export function quote(text) {
  const line = text.replaceAll('"', "'").trim()

  return line.length > QUOTE_MAX ? `${line.slice(0, QUOTE_MAX - 1)}…` : line
}

// The line of an unknown notice: "Review skipped: <why>", else the first line after the marker.
function unknownLine(lines) {
  const stated = lines.find((line) => /^Review skipped:\s*\S/i.test(line))
  if (stated) return quote(stated)
  const marker = lines.findIndex((line) => UNKNOWN.test(line))
  const next = lines.slice(marker + 1).find((line) => !UNKNOWN.test(line))

  return next ? quote(next) : null
}

function filesOf(lines) {
  const text = lines.join('\n')
  const over = text.match(/(\d+) files?,? which is (\d+) over the limit of (\d+)/i)
  if (over) return { count: Number(over[1]), over: Number(over[2]), limit: Number(over[3]) }
  const exceed = text.match(/(\d+) files? exceed(?:s|ed)? the limit of (\d+)/i)
  if (exceed) {
    const [count, limit] = [Number(exceed[1]), Number(exceed[2])]
    return { count, over: count - limit, limit }
  }
  const count = Number(text.match(/(\d+) files\b/i)?.[1])

  // A count not above the limit cannot be what exceeded it: treat it as no count.
  return Number.isNaN(count) || count <= MAX_FILES
    ? { limit: MAX_FILES }
    : { count, over: count - MAX_FILES, limit: MAX_FILES }
}

// The cause named by the visible lines of one notice, or null when they are no notice.
// { cause: 'bot' | 'files' | 'limit' | 'manual' | 'unknown', count?, over?, limit?, minutes?, quote? }
export function noticeOfLines(lines) {
  if (matches(lines, BOT)) return { cause: 'bot' }
  if (matches(lines, FILES)) return { cause: 'files', ...filesOf(lines) }
  if (matches(lines, LIMIT)) return { cause: 'limit', minutes: waitMinutes(lines) }
  if (matches(lines, MANUAL)) return { cause: 'manual' }
  if (matches(lines, UNKNOWN)) return { cause: 'unknown', quote: unknownLine(lines) }

  return null
}

// The newest notice among CodeRabbit's issue comments (anyone else's is ignored), with its time.
export function latestCommentNotice(comments) {
  const newest = comments
    .filter(isCodeRabbit)
    .toSorted(
      (a, b) =>
        Date.parse(b.updated_at ?? '') - Date.parse(a.updated_at ?? '') ||
        (b.id ?? 0) - (a.id ?? 0),
    )
  for (const comment of newest) {
    const notice = noticeOfLines(visibleLines(comment.body ?? ''))
    if (notice) return { ...notice, at: comment.updated_at ?? null }
  }

  return null
}

// The notice a check run of CodeRabbit tells with its title (never its summary), with the time the
// run completed; a check concluded as skipped with no known cause is an unknown notice, quoting its
// title when it has one.
export function checkNotice(run) {
  const title = (run?.output?.title ?? '').trim()
  const lines = title ? [title] : []
  const known = noticeOfLines(lines)
  const notice =
    known ??
    (run?.conclusion === 'skipped'
      ? { cause: 'unknown', quote: title ? quote(title) : null }
      : null)

  return notice && { ...notice, at: run.completed_at ?? null }
}

// The notice in force between CodeRabbit's newest notice comment and the head's check run: the
// newer of the two, the comment when the check gives no time.
export function currentNotice(comment, check) {
  if (!comment || !check) return comment ?? check
  const [commentAt, checkAt] = [Date.parse(comment.at ?? ''), Date.parse(check.at ?? '')]

  return checkAt > commentAt || Number.isNaN(commentAt) ? check : comment
}

// When a limit notice says CodeRabbit can be asked again, or null.
export function limitUntil(notice) {
  if (notice?.cause !== 'limit' || notice.minutes == null || !notice.at) return null

  return formatUntil(notice.at, notice.minutes)
}
