import { fileURLToPath } from 'node:url'

export function trailers(number, parent) {
  return [`Refs: #${number}`, parent && `PRD: #${parent}`].filter(Boolean).join('\n')
}

export function tagIssue(text, number) {
  return text.replaceAll(`@wip(#${number})`, `@issue(#${number})`)
}

// Ticket 532: the agent writes the title, in English (AGENTS.md section 7); the issue's is in Spanish.
// GitHub adds " (#N)" when it squashes, and commitlint ends a commit header at 100 characters.
export const TITLE_MAX = 93

// Note 618: the session writes the PR's title and summary while it works, in the folder's
// .work/pr-<n>.md, git-ignored like the rest of .work/: the first line is the title (a leading `# `
// is dropped), the rest the summary. Named by the ticket, so another ticket's file is never read.
export const prFileOf = (number) => `.work/pr-${number}.md`

export function parsePrFile(text) {
  if (typeof text !== 'string') return null
  const [first = '', ...rest] = text
    .replace(/^\uFEFF/, '')
    .trimStart()
    .split(/\r?\n/)
  const title = first.replace(/^#\s+/, '').trim()
  return { title: title || undefined, summary: rest.join('\n').trim() || null }
}
const CONVENTIONAL =
  /^(feat|fix|chore|docs|refactor|test|perf|build|ci|style|revert)(\([^)]+\))?!?: \S/

// The second PR of a ticket and the later ones say which part they are.
export function prTitle(title, part) {
  const given = title?.trim()
  if (!given)
    throw new Error(
      'The PR needs --title "<type>: <subject>", or that title on the first line of .work/pr-<n>.md: a conventional title in English, never the issue\'s.',
    )
  // The subject is the author's: checked before the part is added, as " (PR n)" is no subject.
  if (!CONVENTIONAL.test(given))
    throw new Error(
      `The PR title "${given}" is not conventional: start it with feat:, fix:, chore:…`,
    )
  const full = part > 1 && !/\(PR \d+\)$/.test(given) ? `${given} (PR ${part})` : given
  if (full.length > TITLE_MAX)
    throw new Error(
      `The PR title has ${full.length} characters, more than ${TITLE_MAX}: GitHub adds " (#N)" on squash and commitlint ends the header at 100.`,
    )
  return full
}

// A mechanical move (ADR-0106) also carries `mechanical`, which CI verifies on every push.
export function prLabels(issue, reviewable) {
  const names = (issue.labels ?? []).map((label) => label.name)
  const kept = names.filter((name) => /^(type|area|size):/.test(name))
  return reviewable?.mechanical ? [...kept, 'mechanical'] : kept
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
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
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

/** The number of the PR `gh pr create` printed the URL of. */
export function numberOf(url) {
  const number = Number(url.match(/\/pull\/(\d+)$/)?.[1])
  if (!number) throw new Error(`gh pr create gave no PR URL: "${url}".`)
  return number
}

// What `pnpm work pr` asks of the folder, its arguments and the issue, checked before any fetch,
// check, commit or push and said all at once: each rerun costs an attempt (note 553).
// CI's PR checks: the PR takes the issue's type: and area: labels, and the issue needs a size:.
const LABELS = ['type:', 'area:', 'size:']

export function preflightErrors({ isDirty, isOpen, isSummaryEmpty, title, part, issue }) {
  const errors = []
  if (isDirty) errors.push('There are uncommitted changes: commit or stash them before the PR.')
  if (!isOpen && isSummaryEmpty)
    errors.push(
      `The PR summary is empty: write it under the title in ${prFileOf(issue.number)}, or pass --body-file <summary.md>.`,
    )
  if (!isOpen) {
    try {
      prTitle(title, part)
    } catch (error) {
      errors.push(error.message)
    }
  }
  const names = (issue.labels ?? []).map((label) => label.name)
  for (const prefix of LABELS)
    if (!names.some((name) => name.startsWith(prefix)))
      errors.push(
        `Issue #${issue.number} has no ${prefix} label, which CI checks: pnpm work issue edit ${issue.number} --label ${prefix}<value>.`,
      )
  return errors
}

export function assertPreflight(errors) {
  if (errors.length === 1) throw new Error(errors[0])
  if (errors.length > 1)
    throw new Error(
      `pnpm work pr changed nothing; fix all of these first:\n${errors.map((e) => `- ${e}`).join('\n')}`,
    )
}
