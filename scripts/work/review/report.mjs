// `pnpm work review`: the text printed for the person.
import { bodyFindings } from './findings.mjs'
import { unansweredThreads } from './threads.mjs'

const MAX_ROUNDS = 3

export function reviewReport({
  number,
  sha,
  reviews,
  comments,
  reviewers,
  trusted,
  isSkipped,
  isLimited,
  size,
  alerts,
}) {
  const rounds = reviews.length
  const threads = unansweredThreads(comments, { reviewers, trusted })
  const latest = reviews.at(-1)
  const findings = latest ? bodyFindings(latest.body ?? '') : []
  // The head whose review checks finished: a push after it is not in this report.
  const lines = [
    `PR #${number} · head ${sha.slice(0, 7)} · CodeRabbit round ${rounds} (limit ${MAX_ROUNDS})`,
  ]

  if (isSkipped)
    lines.push(
      'CodeRabbit skipped this PR: no review yet, so this is not a clean round. A PR opened by a bot is never reviewed; the person opens it (docs/process/cycle.md).',
    )
  if (isLimited)
    lines.push(
      ['S', 'M'].includes(size)
        ? `CodeRabbit reached its free review limit: the latest push is not reviewed. On this size:${size} ticket CodeRabbit's review is not needed: CI green, no open CodeQL alerts and a clean spec pass of the reviewer are enough (docs/process/cycle.md).`
        : `CodeRabbit reached its free review limit: the latest push is not reviewed. On a ${size === '?' ? 'ticket whose size cannot be read' : `size:${size} ticket`}, wait for CodeRabbit: ask again with @coderabbitai review when its comment says the limit reset (docs/process/cycle.md).`,
    )
  if (rounds >= MAX_ROUNDS)
    lines.push(
      `Limit of ${MAX_ROUNDS} rounds reached (ADR-0020): what is left after this round goes to an issue with a milestone.`,
    )

  lines.push(
    '',
    threads.length ? `Unanswered threads (${threads.length}):` : 'No unanswered threads.',
  )
  for (const t of threads) lines.push(`  ${t.id} ${t.where} · ${t.by} · ${t.severity} · ${t.title}`)
  lines.push(
    '',
    findings.length
      ? `From the latest review body (${latest.id}):`
      : 'Nothing in the latest review body.',
  )
  for (const f of findings) lines.push(`  ${f}`)
  lines.push('')
  if (typeof alerts === 'string') lines.push(alerts)
  else {
    lines.push(alerts.length ? `Open CodeQL alerts (${alerts.length}):` : 'No open CodeQL alerts.')
    for (const a of alerts) lines.push(`  ${a}`)
  }
  lines.push(
    '',
    `Answer each thread: pnpm work review ${number} --reply <id> --commit <sha> --text "<what changed>"`,
    `                 or: pnpm work review ${number} --reply <id> --not-applicable "<reason>"`,
  )

  return lines.join('\n')
}
