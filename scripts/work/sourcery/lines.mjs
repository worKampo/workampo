// `pnpm work review`: what the report says about the backup reviewer, in our own words.
import { formatUntil, quote } from '../coderabbit/notice.mjs'

export const NO_AI_REVIEWER =
  'Stop: the person decides: split the PR, or keep it without an AI reviewer: then the person reviews it, with an extra pass of the reviewer subagent.'

function skippedLine(title) {
  const first = title.split(/\r?\n/).find((line) => line.trim()) ?? ''

  return `Sourcery skipped this PR${first ? `: "${quote(first)}"` : ''}, so this is not a clean round.`
}

function proposal({ number, repository }) {
  return [
    'Stop: the person asks Sourcery, the backup reviewer (one round):',
    `gh pr edit ${number} --repo ${repository} --add-label sourcery-review`,
    'or this comment on the PR:',
    '@sourcery-ai review',
    `Then: pnpm work review ${number} --wait`,
  ]
}

// The notice, when there is one, tells why CodeRabbit did not review; without it, `down` does.
export function backupLines({ backup, notice, number, repository }) {
  const { down, askedAt, sourcery } = backup
  const lines = []
  const needed = notice?.cause === 'limit' || (!notice && down)
  if (!notice && down === 'failed')
    lines.push("CodeRabbit's check failed, so this is not a clean round.")
  if (!notice && down === 'overdue')
    lines.push(
      `CodeRabbit has not answered the review asked at ${formatUntil(askedAt, 0)} within 30 minutes, so this is not a clean round.`,
    )
  if (sourcery.reviewed)
    lines.push('Sourcery, the backup reviewer, reviewed this PR (its one round).')
  else if (sourcery.skipped !== null || sourcery.failed !== null) {
    lines.push(
      sourcery.skipped !== null
        ? skippedLine(sourcery.skipped)
        : `Sourcery did not review this PR (its check: ${sourcery.failed}), so this is not a clean round.`,
    )
    if (needed && notice?.cause !== 'files') lines.push(NO_AI_REVIEWER)
  } else if (needed && !sourcery.asked) lines.push(...proposal({ number, repository }))

  return lines
}
