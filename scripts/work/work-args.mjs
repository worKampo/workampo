import { checkReviewArgs, REVIEW_HELP } from './review.mjs'
import { checkVerifyArgs, RUN_HELP, VERIFY_HELP } from './verify.mjs'

const COMMANDS = [
  'help',
  'status',
  'inbox',
  'resume',
  'start',
  'pr',
  'close',
  'sync',
  'verify',
  'run',
  'review',
]
const VALUE_OPTIONS = {
  '--title': 'title',
  '--body-file': 'bodyFile',
  '--learning': 'learning',
  '--reply': 'reply',
  '--commit': 'commit',
  '--text': 'text',
  '--not-applicable': 'notApplicable',
}

const VERIFY_FLAGS = {
  '--fresh-data': 'freshData',
  '--keep-data': 'keepData',
  '--live': 'live',
  '--pull': 'pull',
}

export const HELP = `Usage: pnpm work <command> [args]

  status [n…] [--json]    What is in progress; with numbers, the detail of those tickets
  inbox [--json]          Only what waits for the person, with links
  resume [n] [--dry-run]  Switch to the ticket's branch and print where to continue
  start <n> [--refined-ok] [--dry-run]
                          Check the refinement's age, create the ticket's branch and .work/PROGRESS.md, move the card
  pr [--title "<title>"] [--body-file <summary.md>] [--dry-run]
                          On a ticket branch: pnpm check, @wip to @issue, remove .work/, push, open the PR;
                          with the agents' token, print the person's command to open it, then run pr again
  close <n> [--learning "<text>"] [--dry-run]
                          Close the issue as completed, move the card to Done, then sync
  sync [--dry-run]        Fast-forward the main folder's master to origin/master, only when it is
                          clean and on master; otherwise change nothing and say why
${VERIFY_HELP}
${RUN_HELP}
${REVIEW_HELP}

Issue numbers are written 15 or #15.`

export function parseIssueNumber(value) {
  const match = String(value)
    .trim()
    .match(/^#?([1-9]\d*)$/)
  if (!match) throw new Error(`"${value}" is not an issue number: write 15 or #15.`)
  return Number(match[1])
}

export function parseArgs(argv) {
  const [first = 'help', ...rest] = argv
  const command = ['-h', '--help'].includes(first) ? 'help' : first
  if (!COMMANDS.includes(command)) throw new Error(`Unknown command "${command}".\n\n${HELP}`)
  const args = { command, numbers: [], json: false, dryRun: false }
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]
    const eq = arg.indexOf('=')
    const option = arg.startsWith('--') && eq > 0 ? arg.slice(0, eq) : arg
    if (VALUE_OPTIONS[option]) {
      const inline = option === arg ? undefined : arg.slice(eq + 1)
      const value = inline ?? rest[++i]
      // `--learning --dryrun` would otherwise eat a misspelled flag and close for real; text
      // that starts with `--` goes on purpose as `--learning=--text`.
      if (value === undefined || (inline === undefined && value.startsWith('--')))
        throw new Error(`${option} needs a value (write ${option}=<value> if it starts with --).`)
      args[VALUE_OPTIONS[option]] = value
    } else if (arg === '--json') args.json = true
    else if (arg === '--dry-run') args.dryRun = true
    else if (Object.hasOwn(VERIFY_FLAGS, arg) && command === 'verify')
      args[VERIFY_FLAGS[arg]] = true
    else if (Object.hasOwn(VERIFY_FLAGS, arg) && arg !== '--pull' && command === 'run')
      args[VERIFY_FLAGS[arg]] = true
    else if (arg === '--wait' && command === 'review') args.wait = true
    else if (arg === '--refined-ok' && command === 'start') args.refinedOk = true
    else if (arg.startsWith('-')) throw new Error(`Unknown option "${arg}".\n\n${HELP}`)
    else args.numbers.push(parseIssueNumber(arg))
  }
  if (command === 'resume' && args.numbers.length > 1)
    throw new Error('resume takes at most one issue number.')
  if (['inbox', 'pr', 'sync', 'run'].includes(command) && args.numbers.length)
    throw new Error(`${command} takes no issue numbers.`)
  if (['start', 'close', 'verify', 'review'].includes(command) && args.numbers.length !== 1)
    throw new Error(`${command} takes one issue number.`)
  const allowed =
    {
      pr: ['title', 'bodyFile'],
      close: ['learning'],
      review: ['reply', 'commit', 'text', 'notApplicable'],
    }[command] ?? []
  for (const [option, key] of Object.entries(VALUE_OPTIONS))
    if (key in args && !allowed.includes(key)) throw new Error(`${command} takes no ${option}.`)
  if (command === 'review') checkReviewArgs(args)
  if (['verify', 'run'].includes(command)) checkVerifyArgs(args)
  return args
}
