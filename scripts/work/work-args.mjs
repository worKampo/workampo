import { checkReviewArgs, REVIEW_HELP } from './review/review.mjs'
import { checkVerifyArgs, RUN_HELP, VERIFY_HELP } from './verify/verify.mjs'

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
  'issue',
  'board',
  'block',
  'sub-issue',
]
const ISSUE_OPTIONS = {
  create: ['title', 'bodyFile', 'milestone', 'refinementFile'],
  comment: ['bodyFile'],
  edit: ['title', 'bodyFile', 'milestone'],
}
const VALUE_OPTIONS = {
  '--title': 'title',
  '--body-file': 'bodyFile',
  '--learning': 'learning',
  '--reply': 'reply',
  '--commit': 'commit',
  '--text': 'text',
  '--not-applicable': 'notApplicable',
  '--milestone': 'milestone',
  '--refinement-file': 'refinementFile',
  '--by': 'by',
}
const LIST_OPTIONS = { '--label': 'labels', '--remove-label': 'removeLabels' }

const VERIFY_FLAGS = {
  '--fresh-data': 'freshData',
  '--keep-data': 'keepData',
  '--live': 'live',
  '--open': 'open',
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
  issue create --title "<t>" --body-file <f> --milestone <MVP|Post-MVP> --label <l>… [--refinement-file <f>] [--json] [--dry-run]
                          Open an issue as the agents' App, checking the write rules
  issue comment <n> --body-file <f> [--replace] [--json] [--dry-run]
                          Comment on an issue; --replace edits the App's newest comment with the same first line
  issue edit <n> [--title "<t>"] [--body-file <f>] [--milestone <m>] [--label <l>…] [--remove-label <l>…] [--json] [--dry-run]
                          Edit an issue; a new size: label replaces the old ones
  board move <n> <column> [--json] [--dry-run]
                          Move the issue's card to a column of the board's Status field
  block <n> --by <m> [--json] [--dry-run]
                          Mark #n as blocked by #m (nothing is written when it already is)
  sub-issue <prd> <n> [--json] [--dry-run]
                          Make #n a sub-issue of the PRD (refused when it has another parent)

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
  if (command === 'issue') {
    const subcommand = rest.shift()
    if (!Object.hasOwn(ISSUE_OPTIONS, subcommand ?? ''))
      throw new Error(
        subcommand
          ? `Unknown issue subcommand "${subcommand}": use create, comment or edit.`
          : 'issue needs a subcommand: create, comment or edit.',
      )
    Object.assign(args, { subcommand, labels: [], removeLabels: [] })
  }
  if (command === 'board') {
    if (rest.shift() !== 'move') throw new Error('board needs a subcommand: move.')
    args.subcommand = 'move'
  }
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
    } else if (Object.hasOwn(LIST_OPTIONS, arg) && command === 'issue') {
      const value = rest[++i]
      if (value === undefined || value.startsWith('--')) throw new Error(`${arg} needs a value.`)
      args[LIST_OPTIONS[arg]].push(value)
    } else if (arg === '--json') args.json = true
    else if (arg === '--dry-run') args.dryRun = true
    else if (Object.hasOwn(VERIFY_FLAGS, arg) && command === 'verify')
      args[VERIFY_FLAGS[arg]] = true
    else if (Object.hasOwn(VERIFY_FLAGS, arg) && arg !== '--pull' && command === 'run')
      args[VERIFY_FLAGS[arg]] = true
    else if (arg === '--wait' && command === 'review') args.wait = true
    else if (arg === '--replace' && args.subcommand === 'comment') args.replace = true
    else if (arg === '--refined-ok' && command === 'start') args.refinedOk = true
    else if (arg.startsWith('-')) throw new Error(`Unknown option "${arg}".\n\n${HELP}`)
    else if (command === 'board' && !/^#?\d+$/.test(arg)) {
      if (args.column)
        throw new Error(`board move takes one column, got "${args.column}" and "${arg}".`)
      args.column = arg
    } else args.numbers.push(parseIssueNumber(arg))
  }
  if (command === 'resume' && args.numbers.length > 1)
    throw new Error('resume takes at most one issue number.')
  if (['inbox', 'pr', 'sync', 'run'].includes(command) && args.numbers.length)
    throw new Error(`${command} takes no issue numbers.`)
  if (['start', 'close', 'verify', 'review'].includes(command) && args.numbers.length !== 1)
    throw new Error(`${command} takes one issue number.`)
  if (command === 'board') {
    if (args.numbers.length !== 1) throw new Error('board move takes one issue number.')
    if (!args.column) throw new Error('board move needs a column.')
  }
  if (command === 'block') {
    if (args.numbers.length !== 1) throw new Error('block takes one issue number.')
    if (!args.by) throw new Error('block needs --by <issue number>.')
    args.by = parseIssueNumber(args.by)
  }
  if (command === 'sub-issue' && args.numbers.length !== 2)
    throw new Error('sub-issue takes two issue numbers: the PRD and the issue.')
  if (command === 'issue') {
    const one = args.subcommand !== 'create'
    if (args.numbers.length !== (one ? 1 : 0))
      throw new Error(
        one
          ? `issue ${args.subcommand} takes one issue number.`
          : 'issue create takes no issue numbers.',
      )
    if (args.subcommand === 'create' && !(args.title && args.bodyFile))
      throw new Error('issue create needs --title and --body-file.')
    if (args.subcommand === 'comment' && !args.bodyFile)
      throw new Error('issue comment needs --body-file.')
    if (args.subcommand === 'comment' && args.labels.length + args.removeLabels.length)
      throw new Error('issue comment takes no --label nor --remove-label.')
    if (args.subcommand === 'create' && args.removeLabels.length)
      throw new Error('issue create takes no --remove-label.')
    const both = args.labels.filter((label) => args.removeLabels.includes(label))
    if (both.length) throw new Error(`--label and --remove-label both name ${both.join(', ')}.`)
    if (
      args.subcommand === 'edit' &&
      !ISSUE_OPTIONS.edit.some((key) => args[key] !== undefined) &&
      !(args.labels.length + args.removeLabels.length)
    )
      throw new Error(
        'issue edit has nothing to edit: give --title, --body-file, --milestone or a label.',
      )
  }
  const allowed =
    command === 'issue'
      ? ISSUE_OPTIONS[args.subcommand]
      : ({
          pr: ['title', 'bodyFile'],
          close: ['learning'],
          block: ['by'],
          review: ['reply', 'commit', 'text', 'notApplicable'],
        }[command] ?? [])
  for (const [option, key] of Object.entries(VALUE_OPTIONS))
    if (key in args && !allowed.includes(key)) throw new Error(`${command} takes no ${option}.`)
  if (command === 'review') checkReviewArgs(args)
  if (['verify', 'run'].includes(command)) checkVerifyArgs(args)
  return args
}
