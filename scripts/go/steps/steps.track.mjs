// Keeps the plan's marks equal to the commits of the branch while the ticket is built.
import { markedSteps, markSteps, planSteps } from './steps.mjs'

/** `state` is the ticket's own, saved in its comment. Gives a function that marks and counts. */
export function trackSteps({ files, folder, state, isNew }) {
  // A ticket halfway from before the commits said their step: what was marked by hand stays.
  state.byHand ??= isNew ? [] : markedSteps(files.read('plan.md'))
  // Once built nothing is counted: a fix after the merge has another branch, without these commits.
  state.isBuilt ??= Boolean(state.pr || state.merged || state.repairs)

  const doneSteps = (plan) => {
    if (state.isBuilt) return planSteps(plan).steps.map((step) => step.number)
    const committed = folder.committedSteps(state.branch)
    return committed ? [...new Set([...state.byHand, ...committed])] : markedSteps(plan)
  }

  return () => {
    const plan = files.read('plan.md')
    const done = doneSteps(plan)
    const right = state.isBuilt ? plan : markSteps(plan, done)
    if (right !== plan) files.write('plan.md', right)
    // For the check of each commit (steps.commit.mjs).
    const text = JSON.stringify({ done })
    if (plan && files.read('steps.json') !== text) files.write('steps.json', text)
    return planSteps(right)
  }
}
