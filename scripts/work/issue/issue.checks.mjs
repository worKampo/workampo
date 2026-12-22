import { writeProblems } from './write-rules/write-rules.mjs'

const MILESTONES = ['MVP', 'Post-MVP']
export const sizeOf = (labels) => labels.filter((label) => label.startsWith('size:'))

// Notes and PRDs have no size label (refinement: firm ticket or note).
const needsSize = ({ title, body }) =>
  !title.startsWith('[PRD]') && !body.startsWith('Pendiente de refinar')

export function milestoneProblems(milestone) {
  if (!milestone) return [`milestone is required: ${MILESTONES.join(' or ')}`]
  return MILESTONES.includes(milestone)
    ? []
    : [`milestone "${milestone}" is not ${MILESTONES.join(' or ')}`]
}

// pending: a firm ticket whose proposed size waits for the person's confirmation (refinement),
// so it may have no size: yet, never two.
export function sizeProblems({ title, body, labels, pending = false }) {
  const sizes = sizeOf(labels)
  if (sizes.length > 1) return [`exactly one size: label is needed, found ${sizes.length}`]
  return needsSize({ title, body }) && !sizes.length && !pending
    ? ['exactly one size: label is needed, found 0']
    : []
}

export const textProblems = (where, text) => writeProblems(text).map((p) => `${where}: ${p}`)

export function refuse(problems) {
  if (problems.length) throw new Error(`Refused:\n- ${problems.join('\n- ')}`)
}

export const isPrd = (labels) => labels.includes('type:prd')
