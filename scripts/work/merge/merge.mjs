// `pnpm work merge <pr>`: in the no-customers mode (work.noCustomers), the App squash-merges a PR of
// a size:S or size:M ticket when every gate passes; otherwise it lists every missing gate and
// merges nothing. Level 1 critical paths, size:L, merge's own gates and a path that differs only by
// case from another are the person's merge; the level 1 entries tagged for the mode count at level 2,
// as the mode always applies here: apps/api/src/index.ts, and an added D1 migration that SQLite
// judges additive over its folder at the merge base (with its meta json), which then needs the
// reviewer's security pass. It runs only from a clean master at origin/master, so master's code and
// files judge the PR.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CRITICAL_PATHS_FILE,
  criticalFiles,
  parseCriticalPaths,
} from '../../lib/critical-paths/critical-paths.mjs'
import { tryRun } from '../github-cli/github-cli.mjs'
import { CODEQL, CODERABBIT, ghList, SOURCERY } from '../review/review.reviewers.mjs'
import { openAlerts, unansweredThreads } from '../review/review.threads.mjs'
import { ticketLabels } from '../review/wait/wait.mjs'
import { fetchHead, masterCheckout, readDiff, treePaths } from './merge.checkout.mjs'
import { caseCollisions, diffGate } from './merge.diff-gates.mjs'
import { baseGate, behindGate, ciGate, sizeGate } from './merge.gates.mjs'
import { codeqlGate, passGate, reviewsGate, threadsGate } from './merge.review-gates.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const REQUIRED_CHECKS_FILE = '.github/rulesets/master-checks.json'

export const MERGE_HELP = `  merge <pr> [--dry-run]  With work.noCustomers, from the main folder on an up-to-date master: the App
                          squash-merges a PR to master of a ticket with one size:S or size:M label when
                          CI is green (every check suite done, CodeQL and the checks master's ruleset
                          requires among them), the head is not behind master, CodeRabbit reviewed it,
                          no review requests changes, no reviewer thread is unanswered, no CodeQL alert
                          is open, the reviewer pass (and the security pass for level 2, which
                          includes apps/api/src/index.ts and an added migration that only adds)
                          is at the head
                          and the diff touches no level 1 critical path nor merge's own gates, nor
                          has a path that differs only by case from another at the head or on master;
                          otherwise it lists what is missing and merges nothing`

// The status check contexts the ruleset of master requires, from master's checkout.
function requiredContexts() {
  const ruleset = JSON.parse(readFileSync(join(ROOT, REQUIRED_CHECKS_FILE), 'utf8'))
  return ruleset.rules.flatMap((rule) =>
    (rule.parameters?.required_status_checks ?? []).map((check) => check.context),
  )
}

// How many commits of master the head lacks; null when the compare cannot be read.
function readBehind(io, { repository, sha }) {
  const compare = `repos/${repository}/compare/master...${sha}`
  const text = tryRun(io, { command: 'gh', args: ['api', compare, '--jq', '.behind_by'] })
  return /^\d+$/.test(text?.trim() ?? '') ? Number(text.trim()) : null
}

function missingGates(io, { repository, number, config, sha, master }) {
  const pr = `repos/${repository}/pulls/${number}`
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
  const comments = ghList(io, { path: `${pr}/comments` })
  const reviews = ghList(io, { path: `${pr}/reviews` })
  const base = tryRun(io, { command: 'gh', args: ['api', pr, '--jq', '.base.ref'] })?.trim()
  const { files, contentOf, filesAtBase } = readDiff(io, { master, sha })
  const paths = parseCriticalPaths(readFileSync(join(ROOT, CRITICAL_PATHS_FILE), 'utf8'))
  const { level1, level2 } = criticalFiles({
    files,
    paths,
    contentOf,
    noCustomers: true,
    filesAtBase,
  })
  const collisions = caseCollisions({ files, paths: treePaths(io, [sha, master]) })

  return [
    ...sizeGate(ticketLabels(io, { repository, number })?.map((label) => label.name)),
    ...baseGate(base),
    ...ciGate({
      runs: ghList(io, { path: `${commit}/check-runs?filter=all`, jq: '.check_runs[]' }),
      statuses: ghList(io, { path: `${commit}/statuses` }),
      suites: ghList(io, { path: `${commit}/check-suites`, jq: '.check_suites[]' }),
      sha,
      required: requiredContexts(),
    }),
    ...behindGate({ behind: readBehind(io, { repository, sha }), base: 'master' }),
    ...reviewsGate({ reviews, comments, number }),
    ...threadsGate({ threads: unansweredThreads(comments, { reviewers, trusted }), number }),
    ...codeqlGate(openAlerts(io, { repository, number })),
    ...passGate({
      comments: ghList(io, { path: `repos/${repository}/issues/${number}/comments` }),
      app,
      sha,
      number,
      level2,
    }),
    ...diffGate({ files, level1, collisions }),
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

  const master = masterCheckout(io, { config })
  const sha = io
    .run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', '.head.sha'])
    .trim()
  fetchHead(io, { config, number, sha })
  const missing = missingGates(io, { repository, number, config, sha, master })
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
