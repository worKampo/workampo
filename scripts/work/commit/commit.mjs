// pnpm work commit <type> <scope> "<subject>": the agent gives only what cannot be deduced; the command
// builds the message (subject in lower case, the trailers of the branch, the co-author line), checks it
// with the same function as the commit-msg hook, and only then runs `git commit` with its hooks. A bad
// message used to fail after minutes of pre-commit tests (#576).
import { join } from 'node:path'
import { branchTicket } from '../../checks/context/context.mjs'
import { lintMessage } from '../../git/commit-msg/commit-msg.mjs'
import { parseTasks } from '../../plan/_shared/tasks.mjs'
import { showSize } from '../coderabbit/size/size.mjs'
import { prdKey } from '../github-cli/github-cli.mjs'

export const COMMIT_HELP = `  commit <type> <scope|-> "<subject>" [--body-file <f>] [--note <n>] [--task <Tn>] [--co-author "<name> <email>"] [--reopen <id>] [--dry-run]
                          Build the message (subject in lower case; Refs, PRD, Task and Co-Authored-By trailers), check it
                          with commitlint before anything, then git commit with its hooks, and print the PR size (from 80
                          reviewable files, cut at the end of the layer or note). --note: the note of a direct-path batch
                          this commit belongs to, named in the body ("Note <n> of the batch."; Refs stays the branch's
                          note); --task: a task of
                          .work/tasks.md, by default the one marked doing; --reopen: the id of the person's
                          /reopen-acceptance comment, for a commit that changes the acceptance tests`

const HEADER_MAX = 100
const OPTIONS = {
  '--body-file': 'bodyFile',
  '--note': 'note',
  '--task': 'task',
  '--co-author': 'coAuthor',
  '--reopen': 'reopen',
}

export function parseCommitArgs(rest) {
  const args = { command: 'commit', numbers: [], json: false, dryRun: false }
  const words = []
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]
    if (Object.hasOwn(OPTIONS, arg)) {
      const value = rest[++i]
      if (value === undefined || value.startsWith('--')) throw new Error(`${arg} needs a value.`)
      args[OPTIONS[arg]] = value
    } else if (arg === '--dry-run') args.dryRun = true
    else if (arg.startsWith('--')) throw new Error(`commit takes no ${arg}.`)
    else words.push(arg)
  }
  if (words.length !== 3)
    throw new Error('commit needs <type> <scope|-> "<subject>": write - for no scope.')
  ;[args.type, args.scope, args.subject] = words
  if (args.note !== undefined) {
    const note = /^#?([1-9]\d*)$/.exec(args.note)
    if (!note) throw new Error(`--note takes an issue number, got "${args.note}".`)
    args.note = Number(note[1])
  }
  if (args.reopen !== undefined && !/^\d+$/.test(args.reopen))
    throw new Error(
      `--reopen takes the id of the /reopen-acceptance comment, got "${args.reopen}".`,
    )
  if (args.task !== undefined && !/^T\d+$/.test(args.task))
    throw new Error(`--task takes a task id such as T3, got "${args.task}".`)
  return args
}

// The first letter in lower case; no final full stop. commitlint refuses a subject that starts with an
// acronym or a name with capitals inside (ADR-0093, D1, SystemPage), and lowering it would mangle it:
// the command stops with the way out instead.
export function subjectText(subject) {
  const text = subject.trim().replace(/\.+$/, '')
  const [first = ''] = text.split(/\s/)
  if (/[A-Z0-9]/.test(first.slice(1)))
    throw new Error(
      `The subject starts with "${first}", which commitlint refuses (subject-case): start with another word, e.g. "add ${first} …" or "in ${first}, …".`,
    )
  return text.charAt(0).toLowerCase() + text.slice(1)
}

/**
 * The whole message: header, optional body, then every trailer in one final paragraph (git reads
 * trailers only from the last one). A note of a direct-path batch is named in the body, in plain
 * text: Refs stays the branch's note, the only one commitlint takes.
 */
export function commitMessage({
  type,
  scope,
  subject,
  body,
  ticket,
  note,
  prd,
  task,
  reopen,
  coAuthor,
}) {
  const header = `${type}${scope && scope !== '-' ? `(${scope})` : ''}: ${subjectText(subject)}`
  if (header.length > HEADER_MAX)
    throw new Error(
      `The header has ${header.length} characters, over ${HEADER_MAX}: shorten the subject.\n${header}`,
    )
  const noteLine = note && note !== ticket ? `Note ${note} of the batch.` : undefined
  const text = [body?.trim(), noteLine].filter(Boolean).join('\n')
  const trailers = [
    ticket && `Refs: #${ticket}`,
    prd && `PRD: #${prd}`,
    task && `Task: ${task}`,
    reopen && `Reopen: ${reopen}`,
    coAuthor && `Co-Authored-By: ${coAuthor}`,
  ].filter(Boolean)
  return `${[header, text, trailers.join('\n')].filter(Boolean).join('\n\n')}\n`
}

// .work/ is git-ignored and outlives a ticket in its folder: a tasks file whose title names another
// ticket is someone else's.
export function isOwnTasks(text, ticket) {
  const named = /Ticket #(\d+)/.exec(text.split('\n', 1)[0])
  return !named || Number(named[1]) === ticket
}

// The task marked doing in .work/tasks.md, when there is exactly one.
export function doingTask(text) {
  const doing = parseTasks(text).tasks.filter((task) => /^doing$/i.test(task.status ?? ''))
  return doing.length === 1 ? doing[0].id : undefined
}

// The commit is checked locally: it never reads GitHub nor gets the App's token, which would reach
// the hooks and the tests it runs. A ticket started before start kept the PRD, or a direct-path
// branch (no .work/tasks.md), gets no PRD trailer; commitlint does not require one.
function branchPrd(io, { branch, hasTasks }) {
  if (!hasTasks) return undefined
  const kept = gitConfig(io, prdKey(branch))
  return /^\d+$/.test(kept) ? Number(kept) : undefined
}

function gitConfig(io, key) {
  try {
    return io.run('git', ['config', '--get', key]).trim()
  } catch {
    return ''
  }
}

export async function commit(io, { args, root = process.cwd() }) {
  const branch = io.run('git', ['symbolic-ref', '--short', '-q', 'HEAD']).trim()
  const ticket = branchTicket(branch)
  if (!ticket) throw new Error(`${branch || 'This HEAD'} is not a ticket branch: commit needs one.`)
  const tasksFile = join(root, '.work', 'tasks.md')
  const tasksText = io.exists(tasksFile) ? io.readFile(tasksFile) : ''
  const hasTasks = tasksText !== '' && isOwnTasks(tasksText, ticket)
  const message = commitMessage({
    ...args,
    body: args.bodyFile && io.readFile(args.bodyFile),
    ticket,
    prd: branchPrd(io, { branch, hasTasks }),
    task: args.task ?? (hasTasks ? doingTask(tasksText) : undefined),
  })
  const { valid, errors } = await lintMessage(message, { ticket: String(ticket) })
  if (!valid)
    throw new Error(`The message does not pass commitlint:\n${errors.join('\n')}\n\n${message}`)
  if (args.dryRun) {
    io.log(message)
    return { message }
  }
  // The hooks run as in any commit: the pre-commit is never skipped.
  io.run('git', ['commit', '-F', '-'], { input: message, isVisible: true })
  showSize(io)
  return { message }
}
