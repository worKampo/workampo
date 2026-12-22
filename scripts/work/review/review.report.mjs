// `pnpm work review`: the text printed for the person.
import { noticeLines } from '../coderabbit/notice-report.mjs'
import { backupLines } from '../sourcery/lines.mjs'
import { bodyFindings } from './body/body.findings.mjs'
import { isAuthor } from './review.reviewers.mjs'
import { unansweredThreads } from './review.threads.mjs'

const MAX_ROUNDS = 3

export function reviewReport({
  number,
  sha,
  reviews,
  comments,
  reviewers,
  trusted,
  notice,
  backup,
  repository,
  size,
  alerts,
  prSize,
}) {
  const rounds = reviews.length
  const threads = unansweredThreads(comments, { reviewers, trusted })
  // A reply in a thread is an empty review: the findings are in the latest one with a body.
  const latest = reviews.findLast((r) => (r.body ?? '').trim())
  // Only the reviewers' comments: a stranger could copy a finding's title to hide it.
  const threadBodies = comments
    .filter((c) => reviewers.some((r) => isAuthor(c, r)))
    .map((c) => c.body ?? '')
  const findings = latest ? bodyFindings(latest.body ?? '', { threadBodies }) : []
  // The head whose review checks finished: a push after it is not in this report.
  const lines = [
    `PR #${number} · head ${sha.slice(0, 7)} · CodeRabbit round ${rounds} (limit ${MAX_ROUNDS})`,
  ]

  if (notice) lines.push(...noticeLines(notice, size))
  if (notice?.cause === 'bot')
    lines.push(
      'Go back to the person opening the PR: close this one, then run `pnpm work pr --by-person --title "<type>: <subject>"`.',
    )
  lines.push(...backupLines({ backup, notice, number, repository, ...prSize }))
  if (rounds >= MAX_ROUNDS)
    lines.push(
      `Limit of ${MAX_ROUNDS} rounds reached (ADR-0092): what is left after this round goes to an issue with a milestone.`,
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
  if (findings.length)
    lines.push(
      '  These have no thread id for --reply: answer each with a pushed commit cited in the "Progress" comment,',
      '  or with why it does not apply (docs/procedures/work.md#review).',
    )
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
