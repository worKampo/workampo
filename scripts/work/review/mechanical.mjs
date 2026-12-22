// A mechanical move (ADR-0106): a PR labelled `mechanical` has no CodeRabbit round, and
// `pnpm work review --wait` waits for its CI checks instead. CI reruns the verifier while the label is
// on, so the label alone gives no skip of a gate: only of the wait for CodeRabbit.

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
  const failed = runs.filter((run) => CI_JOBS.includes(run.name) && run.status === 'completed')
  const red = failed.find((run) => !['success', 'skipped'].includes(run.conclusion))
  if (red) throw new Error(`CI job ${red.name} ended ${red.conclusion} on the head (ADR-0106)`)
  const running = runs
    .filter((run) => run.status !== 'completed' && !skip.includes(run.name))
    .map((run) => run.name)
  const missing = CI_JOBS.filter((name) => !runs.some((run) => run.name === name))

  return [...running, ...missing]
}
