import { checkOrderArgs } from './order/order-args.mjs'
import { checkReviewArgs } from './review/review.mjs'
import { checkVerifyArgs } from './verify/verify.mjs'
import { HELP } from './work-help.mjs'

export { HELP }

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
  'merge',
  'issue',
  'board',
  'block',
  'sub-issue',
  'next',
  'order',
]
const ISSUE_OPTIONS = {
  create: ['title', 'bodyFile', 'milestone', 'refinementFile', 'parent', 'after'],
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
  '--out-of-order': 'outOfOrder',
  '--after': 'after',
  '--parent': 'parent',
}
const LIST_OPTIONS = { '--label': 'labels', '--remove-label': 'removeLabels' }

const VERIFY_FLAGS = {
  '--fresh-data': 'freshData',
  '--keep-data': 'keepData',
  '--live': 'live',
  '--open': 'open',
  '--pull': 'pull',
}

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
    const subcommand = rest.shift()
    if (!['move', 'sort'].includes(subcommand))
      throw new Error('board needs a subcommand: move or sort.')
    args.subcommand = subcommand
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
    else if (arg === '--reviewer-clean' && command === 'review')
      args.reviewerClean = rest[i + 1] === 'security' ? rest[++i] : true
    else if (arg === '--part' && command === 'pr') args.part = true
    else if (arg === '--by-person' && command === 'pr') args.byPerson = true
    else if (arg === '--replace' && args.subcommand === 'comment') args.replace = true
    else if (arg === '--first') args.first = true
    else if (arg === '--remove') args.remove = true
    else if (arg === '--move') args.move = true
    else if (arg === '--all' && command === 'order') args.all = true
    else if (arg === '--post-mvp' && command === 'order') args.postMvp = true
    else if (arg.startsWith('-')) throw new Error(`Unknown option "${arg}".\n\n${HELP}`)
    else if (command === 'board' && !/^#?\d+$/.test(arg)) {
      if (args.column)
        throw new Error(`board move takes one column, got "${args.column}" and "${arg}".`)
      args.column = arg
    } else args.numbers.push(parseIssueNumber(arg))
  }
  if (command === 'resume' && args.numbers.length > 1)
    throw new Error('resume takes at most one issue number.')
  if (['inbox', 'pr', 'sync', 'run', 'next', 'order'].includes(command) && args.numbers.length)
    throw new Error(`${command} takes no issue numbers.`)
  if (
    ['start', 'close', 'verify', 'review', 'merge'].includes(command) &&
    args.numbers.length !== 1
  )
    throw new Error(`${command} takes one issue number.`)
  if (command === 'board') {
    const count = args.subcommand === 'move' ? 1 : 0
    if (args.numbers.length !== count)
      throw new Error(
        count ? 'board move takes one issue number.' : 'board sort takes no issue numbers.',
      )
    if (!args.column) throw new Error(`board ${args.subcommand} needs a column.`)
    if (args.subcommand === 'sort' && (args.after !== undefined || args.first))
      throw new Error('board sort takes no --after nor --first: it follows the order.')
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
  for (const key of ['after', 'parent'])
    if (args[key] !== undefined) args[key] = parseIssueNumber(args[key])
  const allowed =
    command === 'issue'
      ? ISSUE_OPTIONS[args.subcommand]
      : ({
          pr: ['title', 'bodyFile'],
          close: ['learning'],
          block: ['by'],
          board: ['after'],
          start: ['outOfOrder'],
          'sub-issue': ['after'],
          review: ['reply', 'commit', 'text', 'notApplicable'],
        }[command] ?? [])
  for (const [option, key] of Object.entries(VALUE_OPTIONS))
    if (key in args && !allowed.includes(key)) throw new Error(`${command} takes no ${option}.`)
  checkOrderArgs(args)
  if (command === 'review') checkReviewArgs(args)
  if (['verify', 'run'].includes(command)) checkVerifyArgs(args)
  return args
}
