// The one count of steps a person sees: the agent's, from plan.md, and then the program's three.
// plan.md never has the program's, so the check of each commit does not ask for them.
import { BOX, planSteps } from './steps.mjs'

const OWN = [
  'Revisión interna',
  'PR: tests y comentarios, hasta fusionarla',
  'Comprobar que funciona en staging',
]
const OWN_LINES = new RegExp(
  `${OWN.map((text) => `\\n- \\[[ x]\\] \\d+\\. ${text}`).join('')}\\s*$`,
)

// A fix after the merge goes through a review and a PR again, but it is all part of the last step.
const ownDone = ({ isReviewed, pr, merged, repairs, isWorking }) =>
  [isReviewed || pr || merged || repairs, merged || repairs, isWorking].map(Boolean)

/**
 * { steps, done, all, next }: `done` are the numbers, `all` how many there are, and `next` the one
 * to do now. While the agent has not finished there is no step of the program to begin.
 */
export function countSteps(plan, state) {
  const agent = planSteps(plan).steps.map((step) => ({
    ...step,
    isMarked: step.isMarked || Boolean(state.isBuilt),
  }))
  if (!agent.length) return { steps: [], done: [], all: 0, next: null }
  const isDone = ownDone(state)
  const own = OWN.map((text, i) => ({
    ...{ number: agent.length + i + 1, text },
    ...{ isMarked: isDone[i], isOwn: true },
  }))
  const steps = [...agent, ...own]
  const open = steps.find((step) => !step.isMarked)
  return {
    ...{ steps, all: steps.length },
    done: steps.filter((step) => step.isMarked).map((step) => step.number),
    next: !open || (open.isOwn && !state.isBuilt) ? null : open,
  }
}

/** The plan with every step numbered, the program's too, as the ticket's comment has it. */
export function fullPlan(plan, state) {
  const { steps } = countSteps(plan, state)
  if (!steps.length) return plan.trim()
  const left = [...steps]
  const box = ({ number, isMarked, text }) => `- [${isMarked ? 'x' : ' '}] ${number}. ${text}`
  const lines = plan.trim().split(/\r?\n/)
  const agent = lines.map((line) => (BOX.test(line) ? box(left.shift()) : line))
  return [...agent, ...left.map(box)].join('\n')
}

/** Only the agent's part of a plan that was read from the comment. */
export const agentPlan = (plan) => plan.replace(OWN_LINES, '')

/** The whole plan as the console shows it. */
export const planText = (plan) =>
  plan.replace(/^- \[([ x])\]/gm, (_, box) => (box === 'x' ? '[✓]' : '[ ]'))
