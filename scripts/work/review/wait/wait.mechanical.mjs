// A mechanical move (ADR-0106): a PR labelled `mechanical` has no CodeRabbit round, and
// `pnpm work review --wait` waits for its CI checks instead. CI reruns the verifier while the label is
// on, so the label alone gives no skip of a gate: only of the wait for CodeRabbit.
import { sourceryState } from '../../sourcery/backup/backup.mjs'

// When the PR carries `mechanical`, the time the label was last added ('' when GitHub does not say);
// null when it does not carry it or the labels cannot be read.
export function mechanicalLabel(io, { repository, number }) {
  try {
    const jq = '[.labels[]?.name] | join(",")'
    const names = io.run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', jq])
    if (!names.trim().split(',').includes('mechanical')) return null
    const added = '.[] | select(.event == "labeled" and .label.name == "mechanical") | .created_at'
    const events = `repos/${repository}/issues/${number}/events?per_page=100`
    const times = io.run('gh', ['api', events, '--paginate', '--jq', added]).trim().split('\n')
    return times.at(-1) ?? ''
  } catch {
    return null
  }
}

// CI's jobs on every PR (ci.yml, e2e.yml, traceability.yml, which reruns the verifier): pending until
// GitHub registers them, so a wait right after a push does not end at once.
const CI_JOBS = ['check', 'e2e', 'check-pr']

// The head's CI jobs still running or not registered yet. A CI job that failed is named: the PR is
// not ready (ADR-0106). check-pr runs the verifier only once the label is on, so a run that started
// before the label was added (`labelledAt`), or any when that time is unknown (''), is no evidence:
// it counts as not registered yet.
export function runningChecks(runs, { labelledAt }) {
  // The newest run of each CI job: a run that a later push or label superseded was cancelled.
  const latest = [...Map.groupBy(runs, (run) => run.name)]
    .filter(([name]) => CI_JOBS.includes(name))
    .map(([, same]) =>
      same.reduce((newest, run) => ((run.id ?? 0) > (newest.id ?? 0) ? run : newest)),
    )
    .filter((run) => run.name !== 'check-pr' || (labelledAt !== '' && run.started_at >= labelledAt))
  const done = latest.filter((run) => run.status === 'completed')
  // A cancelled newest run is waiting for the run that replaces it, not red.
  const red = done.find((run) => !['success', 'skipped', 'cancelled'].includes(run.conclusion))
  if (red) throw new Error(`CI job ${red.name} ended ${red.conclusion} on the head (ADR-0106)`)
  const isRunning = (run) => run.status !== 'completed' || run.conclusion === 'cancelled'
  const running = latest.filter(isRunning).map((run) => run.name)
  const missing = CI_JOBS.filter((name) => !latest.some((run) => run.name === name))

  return [...running, ...missing]
}

// The poll of a mechanical move: no review asked, no notice, no backup reviewer; CodeRabbit's
// reviews the PR already has (before it was a mechanical one) are still reported.
export const mechanicalPoll = (check, reviews) => ({
  check,
  asked: null,
  notice: null,
  reviews,
  backup: {
    down: null,
    askedAt: null,
    sourcery: sourceryState({ comments: [], reviews: [], labels: [], run: null, trusted: [] }),
  },
})
