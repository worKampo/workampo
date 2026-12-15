// `pnpm work merge <pr>`: in the no-customers mode (work.noCustomers), the App squash-merges a PR of
// a size:S or size:M ticket when every gate passes; otherwise it lists every missing gate and
// merges nothing. Level 1 critical paths, size:L and merge's own gates are the person's merge.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CRITICAL_PATHS_FILE,
  parseCriticalPaths,
  patchesByFile,
} from '../../lib/critical-paths.mjs'
import { tryRun } from '../github-cli.mjs'
import { CODEQL, CODERABBIT, ghList, SOURCERY } from '../review/reviewers.mjs'
import { openAlerts, unansweredThreads } from '../review/threads.mjs'
import { ticketSize } from '../review/wait.mjs'
import {
  behindGate,
  ciGate,
  codeqlGate,
  diffGate,
  passGate,
  sizeGate,
  threadsGate,
} from './gates.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const REQUIRED_CHECKS_FILE = '.github/rulesets/master-checks.json'

export const MERGE_HELP = `  merge <pr> [--dry-run]  With work.noCustomers, the App squash-merges a PR of a size:S or size:M ticket when
                          CI is green (with every check master's ruleset requires), the head is not behind
                          master, no reviewer thread is unanswered, no CodeQL alert is open, the reviewer
                          pass is at the head and the diff touches no level 1 critical path nor merge's own
                          gates; otherwise it lists what is missing and merges nothing`

// The changed files, a renamed file's old path too, and each file's patch (none when GitHub does
// not give the diff, so every critical file counts).
function readDiff(io, { repository, number }) {
  const pr = `repos/${repository}/pulls/${number}`
  const files = ghList(io, {
    path: `${pr}/files`,
    jq: '.[] | {filename, previous_filename}',
  }).flatMap((f) => [f.filename, f.previous_filename].filter(Boolean))
  const diff = tryRun(io, {
    command: 'gh',
    args: ['api', pr, '-H', 'Accept: application/vnd.github.diff'],
  })
  const patches = patchesByFile(diff ?? '')
  return { files: [...new Set(files)], patchOf: (file) => patches.get(file) }
}

// The status check contexts the ruleset of master requires, from the local checkout.
function requiredContexts() {
  const ruleset = JSON.parse(readFileSync(join(ROOT, REQUIRED_CHECKS_FILE), 'utf8'))
  return ruleset.rules.flatMap((rule) =>
    (rule.parameters?.required_status_checks ?? []).map((check) => check.context),
  )
}

// How many commits of the PR's base the head lacks; null when the compare cannot be read.
function readBehind(io, { repository, number, sha }) {
  const pr = `repos/${repository}/pulls/${number}`
  const base = tryRun(io, { command: 'gh', args: ['api', pr, '--jq', '.base.ref'] })?.trim()
  if (!base) return { behind: null, base: 'master' }
  const compare = `repos/${repository}/compare/${base}...${sha}`
  const text = tryRun(io, { command: 'gh', args: ['api', compare, '--jq', '.behind_by'] })
  const behind = /^\d+$/.test(text?.trim() ?? '') ? Number(text.trim()) : null
  return { behind, base }
}

function missingGates(io, { repository, number, config, sha }) {
  const commit = `repos/${repository}/commits/${sha}`
  const app = `${config.github.agentsApp.name}[bot]`
  // The same reviewers and identities `pnpm work review` reads threads with.
  const reviewers = [
    CODERABBIT,
    CODEQL,
    SOURCERY,
    { login: config.github.account, type: 'User', name: 'you' },
  ]
  const trusted = [config.github.account, app]
  const comments = ghList(io, { path: `repos/${repository}/pulls/${number}/comments` })
  const { files, patchOf } = readDiff(io, { repository, number })
  const paths = parseCriticalPaths(readFileSync(join(ROOT, CRITICAL_PATHS_FILE), 'utf8'))

  return [
    ...sizeGate(ticketSize(io, { repository, number })),
    ...ciGate({
      runs: ghList(io, { path: `${commit}/check-runs`, jq: '.check_runs[]' }),
      statuses: ghList(io, { path: `${commit}/statuses` }),
      sha,
      required: requiredContexts(),
    }),
    ...behindGate(readBehind(io, { repository, number, sha })),
    ...threadsGate({ threads: unansweredThreads(comments, { reviewers, trusted }), number }),
    ...codeqlGate(openAlerts(io, { repository, number })),
    ...passGate({
      comments: ghList(io, { path: `repos/${repository}/issues/${number}/comments` }),
      app,
      sha,
      number,
    }),
    ...diffGate({ files, paths, patchOf }),
  ]
}

export function merge(io, { args, config }) {
  const [number] = args.numbers
  const repository = config.github.repository
  if (config.work?.noCustomers !== true)
    throw new Error(
      `work.noCustomers is off in project.yaml: the App merges nothing; PR #${number} lo fusiona la persona.`,
    )
  if (!(args.dryRun || io.env?.GH_TOKEN))
    throw new Error(
      "The merge is the agents' App's: GH_TOKEN=$(node scripts/github/app-token.mjs). Nothing was merged.",
    )

  const sha = io
    .run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', '.head.sha'])
    .trim()
  const missing = missingGates(io, { repository, number, config, sha })
  if (missing.length)
    throw new Error(
      [
        `PR #${number} not merged; missing at ${sha.slice(0, 7)}:`,
        // A gate's detail lines come indented: they stay under its item.
        ...missing.map((line) => (line.startsWith(' ') ? `  ${line}` : `- ${line}`)),
      ].join('\n'),
    )
  if (args.dryRun)
    return io.log(`Every gate passes at ${sha.slice(0, 7)}: PR #${number} would be merged.`)

  // `sha`: GitHub refuses the merge if the head moved after the gates were read.
  io.run('gh', [
    'api',
    '--method',
    'PUT',
    `repos/${repository}/pulls/${number}/merge`,
    '-f',
    'merge_method=squash',
    '-f',
    `sha=${sha}`,
  ])
  io.log(
    `PR #${number} squash-merged by the App at ${sha.slice(0, 7)}. Next: pnpm work close <ticket>.`,
  )
}
