import { fileURLToPath } from 'node:url'
import { hasLabel } from '../board/ticket-fields.mjs'

const TYPE_BY_LABEL = [
  ['type:feature', 'feat'],
  ['type:bug', 'fix'],
]

export function trailers(number, parent) {
  return [`Refs: #${number}`, parent && `PRD: #${parent}`].filter(Boolean).join('\n')
}

export function tagIssue(text, number) {
  return text.replaceAll(`@wip(#${number})`, `@issue(#${number})`)
}

export const prTitle = (issue, title) => (title?.trim() ? title : generatedTitle(issue))

// The second PR of a ticket and the later ones say which part they are.
export function titleOfPart(title, part) {
  return part > 1 && !/\(PR \d+\)$/.test(title) ? `${title} (PR ${part})` : title
}

function generatedTitle(issue) {
  const type = TYPE_BY_LABEL.find(([label]) => hasLabel(issue, label))?.[1] ?? 'chore'
  const subject = issue.title.trim().replace(/\.$/, '')
  return `${type}: ${subject[0].toLowerCase()}${subject.slice(1)}`
}

export function prLabels(issue) {
  return (issue.labels ?? [])
    .map((label) => label.name)
    .filter((name) => /^(type|area|size):/.test(name))
}

export const PLACEHOLDER = '<!-- Filled by the agent:'

// The heading is ours: a summary that starts with its own would show it twice.
// Only the heading and the blank lines after it go: the first line's indentation stays.
// A heading has at most 3 leading spaces; with 4 it is a line of a code block and stays.
export const summaryText = (summary) =>
  summary?.replace(/^(?:[ \t]*\r?\n)*[ ]{0,3}## Summary[ \t]*(\r?\n[ \t]*)*\r?\n/, '').trimEnd()

// Ticket 363: the template's "Test plan", unless the summary brings its own (a heading has at
// most 3 leading spaces, as above, and may close with a run of #).
const TEST_PLAN_HEADING = /^[ ]{0,3}## Test plan(?:[ \t]+#+)?[ \t]*$/
const FENCE = /^[ ]{0,3}(`{3,}|~{3,})/

// A fence closes with the same character, at least as long, and nothing after it.
const closesFence = (line, fence) => {
  const mark = line.match(FENCE)?.[1]
  return (
    Boolean(mark) &&
    mark[0] === fence[0] &&
    mark.length >= fence.length &&
    /^[ ]{0,3}[`~]+[ \t]*$/.test(line)
  )
}

// A heading inside a fenced code block is an example, not the section.
function hasTestPlan(text) {
  let fence = null
  for (const line of (text ?? '').split(/\r?\n/)) {
    if (fence) fence = closesFence(line, fence) ? null : fence
    else if (FENCE.test(line)) fence = line.match(FENCE)[1]
    else if (TEST_PLAN_HEADING.test(line)) return true
  }
  return false
}

function testPlan(text, workLog) {
  if (hasTestPlan(text)) return ''
  const verification = workLog
    ? `- Verification package: [the issue's "Work log" comment](${workLog}).`
    : '- No verification package for this ticket.'
  return `\n## Test plan\n\n- \`pnpm check\` green.\n${verification}\n`
}

export function prBody({ number, parent, summary, part = 1, workLog }) {
  const text = summaryText(summary)
  const partLine = part > 1 ? `\nPR ${part} of the ticket` : ''

  return `${parent ? `PRD #${parent}` : 'PRD: none'}\nTicket #${number}${partLine}

## Summary

${text || `${PLACEHOLDER} pnpm work pr --body-file <summary.md> -->`}
${testPlan(text, workLog)}`
}

// Opening the PR is step 8 whatever step .work/PROGRESS.md was last left at.
export function progressComment(progress, tasks) {
  const table = (tasks ?? '').split(/\r?\n/).filter((line) => line.startsWith('|'))
  const atReview = progress
    .trim()
    .replace(/^Step: .*$/m, 'Step: Deliver › Pull request')
    .replace(
      /^Next: .*$/m,
      'Next: review rounds with `pnpm work review <pr> --wait` (docs/process/cycle.md#pr-review)',
    )

  return `${atReview}${table.length ? `\n\n## Tasks\n\n${table.join('\n')}` : ''}\n`
}

// The person's command to open the PR with their own account, when nobody opens it for them.
const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
// PowerShell ends a single-quoted string at any of these quotes; doubling one keeps it.
const quoted = (text) => `'${text.replace(/['‘-‛]/g, '$&$&')}'`

// The lines `pnpm work pr` prints: the reason the machine account did not open it, the command, the
// warnings, the box to tick when some file is reviewable, and what to tell the session.
export function personLines({ reason, repo, branch, title, path, labels, warnings, ...rest }) {
  const { reviewable, part } = rest
  const flags = labels.map((label) => `--label ${quoted(label)}`)

  return [
    ...(reason ? [reason] : []),
    'Open the PR with your account (PowerShell):',
    // -LiteralPath: brackets in a path are wildcards to PowerShell. ROOT keeps its trailing
    // separator, so a drive root stays the drive root and not the current folder of that drive.
    `  cd -LiteralPath ${quoted(ROOT)}`,
    `  gh pr create --repo ${repo} --base master --head ${quoted(branch)} --title ${quoted(title)} --body-file ${quoted(path)} ${flags.join(' ')}`,
    ...warnings,
    ...(reviewable.length
      ? [
          'Then tick the "Trigger review" box in CodeRabbit\'s comment on the PR (it appears a moment after the PR opens), once: the review is asked once here because an automatic review would review every push.',
        ]
      : []),
    `Then tell the session the PR is open: the session, never you, runs pnpm work pr${part ? ' --part' : ''} again (Plan and Progress comments as the App, card to Review).`,
  ].join('\n')
}
