// The commands of `pnpm work` and the options parseArgs reads (work-args.mjs).
export const COMMANDS = [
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
  'progress',
  'merge',
  'issue',
  'board',
  'block',
  'sub-issue',
  'next',
  'order',
  'screens',
]
export const ISSUE_OPTIONS = {
  create: ['title', 'bodyFile', 'milestone', 'refinementFile', 'parent', 'after'],
  comment: ['bodyFile'],
  edit: ['title', 'bodyFile', 'milestone'],
}
export const VALUE_OPTIONS = {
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
  '--name': 'name',
  '--path': 'path',
  '--mockup': 'mockup',
  '--email': 'email',
}
export const LIST_OPTIONS = { '--label': 'labels', '--remove-label': 'removeLabels' }

export const VERIFY_FLAGS = {
  '--fresh-data': 'freshData',
  '--keep-data': 'keepData',
  '--live': 'live',
  '--open': 'open',
  '--pull': 'pull',
}

// The value options each command takes; `issue` takes those of its subcommand.
export const VALUES_OF = {
  pr: ['title', 'bodyFile'],
  progress: ['bodyFile'],
  close: ['learning'],
  block: ['by'],
  board: ['after'],
  start: ['outOfOrder'],
  'sub-issue': ['after'],
  review: ['reply', 'commit', 'text', 'notApplicable'],
  screens: ['name', 'path', 'mockup', 'email'],
}
