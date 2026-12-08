import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { moveCard } from '../board/move-card.mjs'
import { hasLabel } from '../board/ticket-fields.mjs'
import { assertIdentity } from '../github/identity.mjs'
import { push } from '../github/push.mjs'
import {
  actor,
  ghJson,
  isHeadedBy,
  latestProgress,
  PROGRESS_FILE,
  parentOf,
  readComments,
  ticketFromBranch,
  trustedAuthors,
  tryRun,
  viewIssue,
} from '../github-cli.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const PLAN_FILE = '.work/plan.md'
const TASKS_FILE = '.work/tasks.md'
const SPECS_DIR = 'modules/_core/docs'
const PLAN_HEADING = /^\s*#{1,6}\s*Plan\s*$/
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

export function prTitle(issue, title) {
  if (title) return title
  const type = TYPE_BY_LABEL.find(([label]) => hasLabel(issue, label))?.[1] ?? 'chore'
  const subject = issue.title.trim().replace(/\.$/, '')
  return `${type}: ${subject[0].toLowerCase()}${subject.slice(1)}`
}

export function prLabels(issue) {
  return (issue.labels ?? [])
    .map((label) => label.name)
    .filter((name) => /^(type|area|size):/.test(name))
}

const PLACEHOLDER = '<!-- Filled by the agent:'

// The heading is ours: a summary that starts with its own would show it twice.
// Only the heading and the blank lines after it go: the first line's indentation stays.
// A heading has at most 3 leading spaces; with 4 it is a line of a code block and stays.
const summaryText = (summary) =>
  summary?.replace(/^(?:[ \t]*\r?\n)*[ ]{0,3}## Summary[ \t]*(\r?\n[ \t]*)*\r?\n/, '').trimEnd()

export function prBody({ number, parent, summary }) {
  const text = summaryText(summary)

  return `${parent ? `PRD #${parent}` : 'PRD: none'}\nTicket #${number}

## Summary

${text || `${PLACEHOLDER} pnpm work pr --body-file <summary.md> -->`}
`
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

const removalMessage = (number) => `chore: remove ticket ${number} temporaries before the PR`

// Once removed, the temporaries are read back from the commit before the removal, so a re-run
// after a failure still posts the "Plan" and "Progress" comments.
function readTemporaries(number, io) {
  const files = [PROGRESS_FILE, PLAN_FILE, TASKS_FILE]
  const isInHead = files.some(
    (file) => tryRun(io, { command: 'git', args: ['cat-file', '-e', `HEAD:${file}`] }) !== null,
  )
  const removal = isInHead
    ? null
    : tryRun(io, {
        command: 'git',
        args: ['log', '-1', '--format=%H', '--fixed-strings', '--grep', removalMessage(number)],
      })?.trim()
  let ref = null
  if (isInHead) ref = 'HEAD'
  else if (removal) ref = `${removal}^`
  const read = (file) =>
    ref ? tryRun(io, { command: 'git', args: ['show', `${ref}:${file}`] }) : null
  return {
    isInHead,
    read,
    progress: read(PROGRESS_FILE),
    plan: read(PLAN_FILE),
    tasks: read(TASKS_FILE),
  }
}

function readSummary(io, { path, saved }) {
  try {
    return io.readFile(path)
  } catch (error) {
    const fromHistory = saved.read(path.replace(/\\/g, '/').replace(/^\.\//, ''))
    if (fromHistory === null) throw error
    return fromHistory
  }
}

function tagSpecs(io, { number, args }) {
  const changed = []
  // Recursive: a large domain becomes a folder of specs.
  for (const entry of io.list(join(ROOT, SPECS_DIR), { recursive: true })) {
    const name = entry.split(sep).join('/')
    if (!name.endsWith('.md')) continue
    const path = join(ROOT, SPECS_DIR, name)
    const text = io.readFile(path)
    const tagged = tagIssue(text, number)
    if (tagged === text) continue
    changed.push(`${SPECS_DIR}/${name}`)
    if (args.dryRun)
      io.log(`Would replace @wip(#${number}) with @issue(#${number}) in ${SPECS_DIR}/${name}`)
    else io.writeFile(path, tagged)
  }
  return changed
}

export function pr(io, { args, config }) {
  assertIdentity(config, io)
  const repo = config.github.repository
  const act = actor(args, io)
  const branch = io.run('git', ['branch', '--show-current']).trim()
  const number = ticketFromBranch(branch)
  if (!number) throw new Error(`"${branch}" is not a ticket branch: pnpm work resume <n> first.`)
  if (io.run('git', ['status', '--porcelain']).trim())
    throw new Error('There are uncommitted changes: commit or stash them before the PR.')
  const issue = viewIssue(io, { number, fields: 'number,title,url,labels,body', config })
  const parent = parentOf(io, { issue, config })
  const saved = readTemporaries(number, io)
  // Before .work/ goes: the summary may live there, or only in history on a retry after the removal.
  const summary = args.bodyFile ? readSummary(io, { path: args.bodyFile, saved }) : null

  // --head matches a fork's branch of the same name too, and anyone can open one on a public repo.
  const open = ghJson(io, [
    'pr',
    'list',
    '--repo',
    repo,
    '--head',
    branch,
    '--state',
    'open',
    '--json',
    'url,number,isCrossRepository',
  ]).find((p) => !p.isCrossRepository)
  // CodeRabbit skips a PR opened by a bot (ticket 130): the person opens it with their own gh.
  const path = join(tmpdir(), `workampo-pr-${number}.md`)
  // A run without --body-file keeps the body an earlier run wrote, summary included.
  const isKept = !summary && io.exists(path)
  // Ticket 268: refuse before any commit or push, or the branch loses .work/ and has no PR.
  const text = summaryText(summary)
  const isEmpty = !text?.trim() || text.includes(PLACEHOLDER)
  if (!open && (isKept ? io.readFile(path).includes(PLACEHOLDER) : isEmpty))
    throw new Error('The PR summary is empty: pass --body-file <summary.md>.')
  act('pnpm', ['check'], { isVisible: true })

  const specs = tagSpecs(io, { number, args })
  if (saved.isInHead || specs.length) {
    if (saved.isInHead) act('git', ['rm', '-r', '-q', '--', '.work'])
    if (specs.length) act('git', ['add', '--', ...specs])
    act('git', ['commit', '-m', `${removalMessage(number)}\n\n${trailers(number, parent)}`])
  }
  push(io, { branch, args, config })

  if (open) io.log(`PR already open: ${open.url}`)
  else {
    if (isKept) io.log(`Keeping the PR body in ${path}.`)
    else if (args.dryRun) io.log(`Would write the PR body to ${path}`)
    else io.writeFile(path, prBody({ number, parent, summary }))
    // PowerShell ends a single-quoted string at any of these quotes; doubling one keeps it.
    const quoted = (text) => `'${text.replace(/['‘-‛]/g, '$&$&')}'`
    const labels = prLabels(issue).map((label) => `--label ${quoted(label)}`)
    io.log(
      [
        'Open the PR with your account (PowerShell):',
        // -LiteralPath: brackets in a path are wildcards to PowerShell. ROOT keeps its trailing
        // separator, so a drive root stays the drive root and not the current folder of that drive.
        `  cd -LiteralPath ${quoted(ROOT)}`,
        `  gh pr create --repo ${repo} --base master --head ${quoted(branch)} --title ${quoted(prTitle(issue, args.title))} --body-file ${quoted(path)} ${labels.join(' ')}`,
        'Then comment "@coderabbitai review" on it: with fewer than 10 stars the repo gets no automatic review.',
        'Then tell the session the PR is open: the session, never you, runs pnpm work pr again (Plan and Progress comments as the App, card to Review).',
      ].join('\n'),
    )
    return
  }

  const comments = open ? readComments(io, { repository: repo, number: open.number }) : []
  const authors = trustedAuthors(config)
  const comment = (body) =>
    act('gh', ['pr', 'comment', branch, '--repo', repo, '--body-file', '-'], { input: body })
  if (saved.plan && !comments.some((c) => isHeadedBy(c, { heading: PLAN_HEADING, authors })))
    comment(`# Plan\n\n${saved.plan.trim()}\n`)
  if (saved.progress && !latestProgress(comments, authors))
    comment(progressComment(saved.progress, saved.tasks))
  moveCard(io, { issueUrl: issue.url, column: 'Review', args, config })
}
