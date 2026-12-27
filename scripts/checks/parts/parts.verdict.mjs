// `check` and `e2e` themselves: green only when every part was. It runs with nothing installed, so it
// imports only Node, and reads the workflow's own `needs` from NEEDS.
import { pathToFileURL } from 'node:url'

/**
 * Why the check is red, or null. A part that failed, was cancelled or never started is no success.
 * Skipped is right only when the plan asked for no part.
 */
export function verdict({ plan, parts }) {
  if (plan?.result !== 'success') return `The plan of the parts ended as: ${plan?.result}.`
  if (parts?.result === 'success') return null
  if (parts?.result === 'skipped' && plan.outputs?.parts === '[]') return null
  return `Not every part is green (${parts?.result}): see the red ones in this same run.`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problem = verdict(JSON.parse(process.env.NEEDS))
  console.log(problem ?? 'Every part is green.')
  process.exitCode = problem ? 1 : 0
}
