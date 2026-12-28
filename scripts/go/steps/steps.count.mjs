// The one count of steps a person sees: the agent's, from plan.md, and then the program's three.
// plan.md never has the program's, so the check of each commit does not ask for them.
import { BOX, planSteps } from './steps.mjs'

const OWN = [
  'Revisión interna',
  'PR: tests y comentarios, hasta fusionarla',
  'Comprobar que funciona en staging',
]
const BUILDING = 'Construcción'
const DELIVERY = 'Entrega'
const OWN_LINES = new RegExp(
  `(?:\\n\\n\\*\\*${DELIVERY}\\*\\*)?${OWN.map((text) => `\\n- \\[[ x]\\] \\d+\\. ${text}`).join('')}\\s*$`,
)

// A fix after the merge goes through a review and a PR again, but it is all part of the last step.
const ownDone = ({ isReviewed, pr, merged, repairs, isWorking }) =>
  [isReviewed || pr || merged || repairs, merged || repairs, isWorking].map(Boolean)

/**
 * { steps, done, all, next, isCodeDone }: `done` are the numbers, `all` how many there are, and
 * `next` the one to do now. While the agent has not finished there is no step of the program to
 * begin. `isCodeDone`: none of the agent's is left.
 */
export function countSteps(plan, state) {
  const agent = planSteps(plan).steps.map((step) => ({
    ...step,
    isMarked: step.isMarked || Boolean(state.isBuilt),
  }))
  if (!agent.length) return { steps: [], done: [], all: 0, next: null, isCodeDone: false }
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
    isCodeDone: agent.every((step) => step.isMarked),
  }
}

/**
 * The plan with every step numbered: { intro, building, delivery }, what it says before its steps,
 * the agent's and the program's. Null while it has no steps.
 */
function planParts(plan, state) {
  const { steps } = countSteps(plan, state)
  if (!steps.length) return null
  const left = [...steps]
  const box = ({ number, isMarked, text }) => `- [${isMarked ? 'x' : ' '}] ${number}. ${text}`
  const lines = plan.trim().split(/\r?\n/)
  const first = lines.findIndex((line) => BOX.test(line))
  const agent = lines.slice(first).map((line) => (BOX.test(line) ? box(left.shift()) : line))
  return {
    intro: lines.slice(0, first).join('\n').trim(),
    building: agent.join('\n'),
    delivery: left.map(box).join('\n'),
  }
}

/** The whole plan, as the ticket's comment has it. */
export function fullPlan(plan, state) {
  const parts = planParts(plan, state)
  if (!parts) return plan.trim()
  const { intro, building, delivery } = parts
  const groups = [`**${BUILDING}**\n${building}`, `**${DELIVERY}**\n${delivery}`]
  return [intro, ...groups].filter(Boolean).join('\n\n')
}

/** Only the agent's part of a plan that was read from the comment, also from before its groups. */
export const agentPlan = (plan) =>
  plan.replace(OWN_LINES, '').replace(new RegExp(`^\\*\\*${BUILDING}\\*\\*\\n(?=- \\[)`, 'm'), '')

const boxText = (text) => text.replace(/^- \[([ x])\]/gm, (_, box) => (box === 'x' ? '[✓]' : '[ ]'))

/** The plan as the console shows it: { intro, building, delivery }, or null while it has no steps. */
export function planText(plan, state) {
  const parts = planParts(plan, state)
  return (
    parts && {
      intro: parts.intro,
      building: `${BUILDING}\n${boxText(parts.building)}`,
      delivery: `${DELIVERY}\n${boxText(parts.delivery)}`,
    }
  )
}
