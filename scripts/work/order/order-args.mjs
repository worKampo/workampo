// The cross-checks of the order options (ADR-0094): --out-of-order, --after, --first, --parent, --remove.
export function checkOrderArgs(args) {
  const { command, subcommand } = args
  const places =
    command === 'sub-issue' ||
    (command === 'issue' && subcommand === 'create') ||
    (command === 'board' && subcommand === 'move')
  if (args.first && !places) throw new Error(`${command} takes no --first.`)
  if (args.move && command !== 'sub-issue') throw new Error(`${command} takes no --move.`)
  if (args.remove && command !== 'block') throw new Error(`${command} takes no --remove.`)
  if (args.outOfOrder !== undefined && !args.outOfOrder.trim())
    throw new Error('--out-of-order needs a reason.')
  if (args.after !== undefined && args.first)
    throw new Error('--after and --first do not go together: choose one position.')
  if (command === 'issue' && args.parent === undefined && (args.after !== undefined || args.first))
    throw new Error('--after and --first need --parent <prd>.')
}
