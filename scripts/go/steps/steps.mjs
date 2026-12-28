// The steps of a ticket's plan, and which are done: what the commits of its branch say with a last
// line `Step: 2`, or `Step: 2, 3`. Nobody has to mark them by hand.
import { execFileSync } from 'node:child_process'

export const BOX = /^(\s*(?:- )?\[)([ x])(\]\s*)(.*)$/i
const NAMED = /^Step:[ \t]*(\d+(?:[ \t]*,[ \t]*\d+)*)[ \t]*$/gim
const REVERTED = /^This reverts commit ([0-9a-f]{40})/gm

/** { steps, done, all, next }: every step with its number, how many are marked and the first open. */
export function planSteps(plan) {
  const boxes = plan.split(/\r?\n/).flatMap((line) => {
    const [, , box, , text] = line.match(BOX) ?? []
    return box ? [{ isMarked: box !== ' ', text: text.replace(/^\d+\. /, '').trim() }] : []
  })
  const steps = boxes.map((step, index) => ({ number: index + 1, ...step }))
  const next = steps.find((step) => !step.isMarked)
  return { steps, done: steps.filter((s) => s.isMarked).length, all: steps.length, next }
}

export const markedSteps = (plan) =>
  planSteps(plan)
    .steps.filter((step) => step.isMarked)
    .map((step) => step.number)

/** The plan with those steps marked, and no other. */
export function markSteps(plan, done) {
  let number = 0
  const mark = (line) =>
    line.replace(/(?<=^\s*(?:- )?\[)[ x](?=\])/i, () => (done.includes(++number) ? 'x' : ' '))
  return plan.split('\n').map(mark).join('\n')
}

export const stepsOf = (message) =>
  [...message.matchAll(NAMED)].flatMap(([, numbers]) => numbers.split(',').map(Number))

/** The steps the commits of a branch say, or null when there is no such branch. */
export function committedSteps({ dir, ref }) {
  // Only the first parent: `push` keeps an undone commit in the history, as the second one.
  const args = ['log', '--first-parent', '--format=%H%x1f%B%x1e', `origin/master..${ref}`]
  let log
  try {
    log = execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  } catch {
    return null
  }
  const undone = new Set()
  const done = new Set()
  // The newest comes first, so what was reverted is known before it is read.
  for (const commit of log.split('\x1e')) {
    const [sha, message = ''] = commit.trim().split('\x1f')
    if (undone.has(sha)) continue
    const reverted = [...message.matchAll(REVERTED)].map((match) => match[1])
    for (const other of reverted) undone.add(other)
    if (!reverted.length) for (const number of stepsOf(message)) done.add(number)
  }
  return [...done]
}
