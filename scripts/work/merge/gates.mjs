// `pnpm work merge`: the gates of the ticket and of CI, each as the lines of what is missing (empty
// when it passes).

const PASSED = ['success', 'neutral', 'skipped']
const SIZES = ['S', 'M']
// The app that runs the workflows: a suite of it with no run yet is a workflow about to start.
const ACTIONS = 'github-actions'
// CodeQL's default setup reports its check run as this app, under this name.
const CODEQL_CHECK = { name: 'CodeQL', app: 'github-advanced-security' }

// The ticket's labels, or null when none could be read: exactly one size:, and S or M.
export function sizeGate(labels) {
  const sizes = (labels ?? []).filter((name) => name.startsWith('size:'))
  if (!sizes.length)
    return [
      'Ticket size: no size: label could be read (the head branch must be a ticket branch of this repo); lo fusiona la persona.',
    ]
  if (sizes.length > 1)
    return [
      `Ticket size: ${sizes.join(', ')}; a ticket has exactly one size: label; lo fusiona la persona.`,
    ]
  const size = sizes[0].slice('size:'.length)
  if (SIZES.includes(size)) return []
  return [`Ticket size: size:${size}, not S or M; lo fusiona la persona.`]
}

export function baseGate(base) {
  if (base === 'master') return []
  return [`The PR's base is ${base || '?'}, not master; lo fusiona la persona.`]
}

// A suite still running, or done without passing. A suite with no run is an app that runs nothing
// on this commit (Renovate's stays queued), except GitHub Actions'.
const isOpenSuite = (suite) =>
  (suite.latest_check_runs_count > 0 || suite.app?.slug === ACTIONS) &&
  !(suite.status === 'completed' && PASSED.includes(suite.conclusion))

const isCodeQl = (run) => run.name === CODEQL_CHECK.name && run.app?.slug === CODEQL_CHECK.app

// Every check run completed as passed, the newest status of every context `success`, every check
// suite completed and CodeQL's check present; pending counts as not green, and so does a head with
// no check at all or without a context the ruleset of master requires (`required`). GitHub enforces
// the required ones too (master-checks has no bypass); this gate is a second guard.
export function ciGate({ runs, statuses, suites = [], sha, required = [] }) {
  const latest = new Map()
  for (const s of statuses) if (!latest.has(s.context)) latest.set(s.context, s)
  if (!(runs.length || latest.size))
    return [`CI is not green at ${sha.slice(0, 7)}: no check has run yet.`]
  const failing = [
    ...runs
      .filter((r) => !(r.status === 'completed' && PASSED.includes(r.conclusion)))
      .map((r) => `${r.name} (${r.status === 'completed' ? r.conclusion : r.status})`),
    ...[...latest.values()]
      .filter((s) => s.state !== 'success')
      .map((s) => `${s.context} (${s.state})`),
    ...required
      .filter((context) => !(runs.some((r) => r.name === context) || latest.has(context)))
      .map((context) => `${context} (missing)`),
    ...suites
      .filter(isOpenSuite)
      .map((s) => `${s.app?.slug ?? '?'} suite (${s.conclusion ?? s.status})`),
    ...(runs.some(isCodeQl) ? [] : [`${CODEQL_CHECK.name} (missing)`]),
  ]
  return failing.length ? [`CI is not green at ${sha.slice(0, 7)}: ${failing.join(', ')}.`] : []
}

// The ruleset's strict policy (the branch up to date with master), which the App's bypass skips
// too; `behind` is null when the compare could not be read.
export function behindGate({ behind, base }) {
  if (behind === null)
    return [`Could not compare the head with ${base}: merge it when the compare reads.`]
  if (behind === 0) return []
  return [
    `The head is behind ${base} by ${behind} commits: merge ${base} into the branch first (no rebase, no force push).`,
  ]
}
