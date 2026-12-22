import { ghJson, ticketFromBranch } from '../github-cli/github-cli.mjs'
import { carriesPrMore, PR_MORE } from '../parts/parts.mjs'

const PR_LIMIT = 1000

// Which PR of the ticket this is: the merged PRs of its branches, plus this one. A ticket
// delivered in several PRs has the earlier ones merged before the next opens.
export function partOf(io, { number, config }) {
  const merged = ghJson(io, [
    'pr',
    'list',
    '--repo',
    config.github.repository,
    '--state',
    'merged',
    '--limit',
    String(PR_LIMIT),
    '--json',
    'number,headRefName,isCrossRepository',
  ])
  return (
    1 +
    merged.filter((p) => !p.isCrossRepository && ticketFromBranch(p.headRefName ?? '') === number)
      .length
  )
}

// `--part` marks a ticket with more PRs to come with the issue label pr:more; the last PR (no
// --part) removes it. Both are no-ops when the label is already as wanted.
export function markParts(act, { issue, args, config }) {
  const repo = config.github.repository
  const carries = carriesPrMore(issue.labels)
  if (args.part && !carries) {
    act('gh', [
      'label',
      'create',
      PR_MORE,
      '--repo',
      repo,
      '--description',
      'The ticket has more PRs to come',
      '--force',
    ])
    act('gh', ['issue', 'edit', String(issue.number), '--repo', repo, '--add-label', PR_MORE])
  } else if (!args.part && carries)
    act('gh', ['issue', 'edit', String(issue.number), '--repo', repo, '--remove-label', PR_MORE])
}

// The App opens the PR only with work.noCustomers and work.appOpensPrs both on (CodeRabbit skips a
// bot's PR without a paid seat); --by-person is the person's flow even then.
export const opensItself = (args, config) =>
  config.work?.noCustomers === true && config.work?.appOpensPrs === true && !args.byPerson

// In the no-customers mode the machine account opens a new PR, when its token is usable;
// --by-person is the person's flow, and nothing reads the token then.
export const triesMachineAccount = (args, config) =>
  config.work?.noCustomers === true && !args.byPerson
