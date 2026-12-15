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

const passed = (item) => item.status === 'completed' && PASSED.includes(item.conclusion)

// A check run is one attempt of a check: the same name of the same app, run again on the commit
// (a rerun, or a later workflow run), replaces it, and the newest one, by id, is the check. A run
// with no id is never replaced.
const checkOf = (run) => (run.id == null ? run : `${run.app?.slug ?? ''}\0${run.name}`)

function latestRuns(runs) {
  const latest = new Map()
  for (const run of runs) {
    const seen = latest.get(checkOf(run))
    if (!seen || run.id > seen.id) latest.set(checkOf(run), run)
  }
  return latest
}

// A suite done without passing whose every run, all of them read, was replaced by a newer passing
// run of its check in another suite: a cancelled workflow run that a later one superseded.
function isSuperseded(suite, { runs, latest }) {
  const own = runs.filter((run) => run.check_suite?.id === suite.id)
  return (
    suite.status === 'completed' &&
    own.length > 0 &&
    own.length >= (suite.latest_check_runs_count ?? 0) &&
    own.every((run) => {
      const last = latest.get(checkOf(run))
      return last.id > run.id && last.check_suite?.id !== suite.id && passed(last)
    })
  )
}

// A suite still running, or done without passing. A suite with no run is an app that runs nothing
// on this commit (Renovate's stays queued), except GitHub Actions'.
const isOpenSuite = (suite) =>
  (suite.latest_check_runs_count > 0 || suite.app?.slug === ACTIONS) && !passed(suite)

const isCodeQl = (run) => run.name === CODEQL_CHECK.name && run.app?.slug === CODEQL_CHECK.app

// The latest run of every check completed as passed, the newest status of every context `success`,
// every check suite completed (a superseded one aside) and CodeQL's check present; pending counts
// as not green, and so does a head with no check at all or without a context the ruleset of master
// requires (`required`). `runs` holds every attempt (`filter=all`). GitHub enforces the required
// ones too (master-checks has no bypass); this gate is a second guard.
export function ciGate({ runs: attempts, statuses, suites = [], sha, required = [] }) {
  const latestRun = latestRuns(attempts)
  const runs = [...latestRun.values()]
  const latest = new Map()
  for (const s of statuses) if (!latest.has(s.context)) latest.set(s.context, s)
  if (!(runs.length || latest.size))
    return [`CI is not green at ${sha.slice(0, 7)}: no check has run yet.`]
  const failing = [
    ...runs
      .filter((r) => !passed(r))
      .map((r) => `${r.name} (${r.status === 'completed' ? r.conclusion : r.status})`),
    ...[...latest.values()]
      .filter((s) => s.state !== 'success')
      .map((s) => `${s.context} (${s.state})`),
    ...required
      .filter((context) => !(runs.some((r) => r.name === context) || latest.has(context)))
      .map((context) => `${context} (missing)`),
    ...suites
      .filter((s) => isOpenSuite(s) && !isSuperseded(s, { runs: attempts, latest: latestRun }))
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
