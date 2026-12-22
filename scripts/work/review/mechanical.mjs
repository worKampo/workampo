// A mechanical move (ADR-0106): a PR labelled `mechanical` has no CodeRabbit round, and
// `pnpm work review --wait` waits for its CI checks instead. CI reruns the verifier while the label is
// on, so the label alone gives no skip of a gate: only of the wait for CodeRabbit.
import { sourceryState } from '../sourcery/backup.mjs'

// Whether the PR carries `mechanical`; false when the labels cannot be read.
export function mechanicalLabel(io, { repository, number }) {
  try {
    const jq = '[.labels[]?.name] | join(",")'
    const names = io.run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', jq])
    return names.trim().split(',').includes('mechanical')
  } catch {
    return false
  }
}

// CI's jobs on every PR (ci.yml, e2e.yml, traceability.yml, which reruns the verifier): pending until
// GitHub registers them, so a wait right after a push does not end at once.
const CI_JOBS = ['check', 'e2e', 'check-pr']

// The head's CI check runs still running or not registered yet, but the `skip` names (the reviewers,
// counted apart). A CI job that failed is named: the PR is not ready (ADR-0106).
export function runningChecks(runs, { skip }) {
  // The newest run of each name: a run that a later push or label superseded was cancelled.
  const latest = [...Map.groupBy(runs, (run) => run.name).values()].map((same) =>
    same.reduce((newest, run) => ((run.id ?? 0) > (newest.id ?? 0) ? run : newest)),
  )
  const done = latest.filter((run) => CI_JOBS.includes(run.name) && run.status === 'completed')
  // A cancelled newest run is waiting for the run that replaces it, not red.
  const red = done.find((run) => !['success', 'skipped', 'cancelled'].includes(run.conclusion))
  if (red) throw new Error(`CI job ${red.name} ended ${red.conclusion} on the head (ADR-0106)`)
  const isRunning = (run) => run.status !== 'completed' || run.conclusion === 'cancelled'
  const running = latest
    .filter((run) => isRunning(run) && !skip.includes(run.name))
    .map((run) => run.name)
  const missing = CI_JOBS.filter((name) => !runs.some((run) => run.name === name))

  return [...running, ...missing]
}

// The poll of a mechanical move: no review asked, no notice, no backup reviewer.
export const mechanicalPoll = (check) => ({
  check,
  asked: null,
  notice: null,
  reviews: [],
  backup: {
    down: null,
    askedAt: null,
    sourcery: sourceryState({ comments: [], reviews: [], labels: [], run: null, trusted: [] }),
  },
})
