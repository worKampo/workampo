// A ticket delivered in several PRs carries the issue label `pr:more` until its last PR: while it
// does, nothing closes the ticket, moves its card to Done or closes its PRD, and its living specs
// keep `@wip(#n)`.
export const PR_MORE = 'pr:more'

// Labels as `gh issue view --json labels` and the issues REST endpoint give them ({ name }), or as
// plain names. Anything else is no label: a missing or malformed list never reads as `pr:more`.
const labelName = (label) => (typeof label === 'string' ? label : label?.name)

export function carriesPrMore(labels) {
  return Array.isArray(labels) && labels.some((label) => labelName(label) === PR_MORE)
}
