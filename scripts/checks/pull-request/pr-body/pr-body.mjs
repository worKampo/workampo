// `Ticket #N`, `PRD #M` when the ticket has a parent, `type:` / `area:` labels (ADR-0092), and no
// GitHub closing keyword before an issue number, in the body or the title (ticket 291).
import { CLOSING_HINT, closingRefs } from '../../../lib/closing-keywords/closing-keywords.mjs'

export const name = 'PR body and labels'

export function bodyErrors({ body, title = '', labels, ticket, parent }) {
  const errors = []
  const warnings = []
  if (ticket && !new RegExp(`\\bTicket #${ticket}\\b`).test(body))
    warnings.push(`the body needs "Ticket #${ticket}"`)
  if (parent && !new RegExp(`\\bPRD #${parent}\\b`).test(body))
    warnings.push(`the body needs "PRD #${parent}" (parent of #${ticket})`)
  for (const ref of closingRefs(body))
    errors.push(`the body closes #${ref} with a closing keyword: ${CLOSING_HINT}`)
  for (const ref of closingRefs(title))
    errors.push(`the title closes #${ref} with a closing keyword: ${CLOSING_HINT}`)
  for (const prefix of ['type:', 'area:'])
    if (!labels.some((label) => label.startsWith(prefix)))
      errors.push(`the PR needs a ${prefix} label`)
  return { errors, warnings }
}

export function check(ctx) {
  // Renovate has no ticket: only its labels are checked.
  const ticket = ctx.isRenovate() ? null : ctx.ticket
  // Pre-launch mode (ADR-0092): a missing Ticket or PRD line only warns.
  return bodyErrors({
    body: ctx.env.PR_BODY ?? '',
    title: ctx.title(),
    labels: ctx.labels,
    ticket,
    parent: ticket && ctx.issue() ? ctx.parent() : null,
  })
}
