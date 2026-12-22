import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isProgressOf, PROGRESS_FILE, tryRun } from '../../github-cli/github-cli.mjs'
import { parsePrFile, prFileOf, tagIssue } from '../pr-text/pr-text.mjs'

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const PLAN_FILE = '.work/plan.md'
const TASKS_FILE = '.work/tasks.md'
const SPECS_DIR = 'modules/_core/docs'

export const removalMessage = (number) => `chore: remove ticket ${number} temporaries before the PR`

// Once removed, the temporaries are read back from the commit before the removal, so a re-run
// after a failure still posts the "Plan" and "Progress" comments.
export function readTemporaries(number, io) {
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
  // .work/ is git-ignored now (plan of 2026-12-19): the folder's copy first, history for older
  // branches. Only when the folder's progress is this ticket's: an earlier ticket's is not read.
  const progressPath = join(ROOT, PROGRESS_FILE)
  const isOwn = io.exists(progressPath) && isProgressOf(io.readFile(progressPath), number)
  const read = (file) => {
    const path = join(ROOT, file)
    // Note 618: a plan whose first line names another ticket is that ticket's, left in the folder.
    const text = isOwn && io.exists(path) ? io.readFile(path) : null
    const other = /Ticket #(\d+)/.exec(text?.split('\n', 1)[0] ?? '')
    if (text !== null && (!other || Number(other[1]) === number)) return text
    return ref ? tryRun(io, { command: 'git', args: ['show', `${ref}:${file}`] }) : null
  }
  return {
    isInHead,
    read,
    progress: read(PROGRESS_FILE),
    plan: read(PLAN_FILE),
    tasks: read(TASKS_FILE),
  }
}

// From the PR's "Progress" comment on, that comment is the state: the folder's copy would mislead a
// session that resumes after a compaction (.claude/hooks/after-compact.mjs reads it first).
export function dropFolderProgress(io, args) {
  if (!args.dryRun) io.remove?.(join(ROOT, PROGRESS_FILE))
}

// The ticket's .work/pr-<n>.md as { title, summary }, or null when the folder has none.
export function readPrFile(io, number) {
  const path = join(ROOT, prFileOf(number))
  return io.exists(path) ? parsePrFile(io.readFile(path)) : null
}

// The PR's summary and title: --body-file and --title, else what the session wrote in
// .work/pr-<n>.md (note 618). Read before .work/ goes: a --body-file there may be only in history
// on a retry after the removal.
export function givenText(io, { args, number, saved }) {
  const file = readPrFile(io, number)
  const summary = args.bodyFile
    ? readSummary(io, { path: args.bodyFile, saved })
    : (file?.summary ?? null)
  return { summary, title: args.title ?? file?.title }
}

export function readSummary(io, { path, saved }) {
  try {
    return io.readFile(path)
  } catch (error) {
    const fromHistory = saved.read(path.replace(/\\/g, '/').replace(/^\.\//, ''))
    if (fromHistory === null) throw error
    return fromHistory
  }
}

// The living specs whose @wip(#n) becomes @issue(#n), each with its new text; nothing is written.
export function specsToTag(io, number) {
  const found = []
  // Recursive: a large domain becomes a folder of specs.
  for (const entry of io.list(join(ROOT, SPECS_DIR), { recursive: true })) {
    const name = entry.split(sep).join('/')
    if (!name.endsWith('.md')) continue
    const path = join(ROOT, SPECS_DIR, name)
    const text = io.readFile(path)
    const tagged = tagIssue(text, number)
    if (tagged !== text) found.push({ spec: `${SPECS_DIR}/${name}`, path, tagged })
  }
  return found
}

// `reviewable`: what countReviewable decided before the merge of master. A spec the merge brought
// would change text in a PR classified as a mechanical move (ADR-0106): stop before writing it.
export function tagSpecs(io, { number, args, reviewable }) {
  const found = specsToTag(io, number)
  if (found.length && reviewable?.mechanical)
    throw new Error(
      `The merge of master brought living specs to tag (${found.map(({ spec }) => spec).join(', ')}): run pnpm work pr again, which counts them and makes this a normal PR.`,
    )
  for (const { spec, path, tagged } of found)
    if (args.dryRun) io.log(`Would replace @wip(#${number}) with @issue(#${number}) in ${spec}`)
    else io.writeFile(path, tagged)
  return found.map(({ spec }) => spec)
}
