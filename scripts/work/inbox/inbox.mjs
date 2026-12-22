import { buildTicket, collect } from '../board/board.mjs'
import { isSet } from '../board/board.ticket-fields.mjs'
import { ghJson } from '../github-cli/github-cli.mjs'

function isApprovedBy(pr, account) {
  const latest = (pr.reviews ?? []).filter((review) => review.author?.login === account).at(-1)
  return latest?.state === 'APPROVED'
}

export function buildInbox(data, { runs, account }) {
  const items = []
  for (const pr of data.prs)
    if (!pr.isDraft && !isApprovedBy(pr, account))
      items.push({ kind: 'review', text: `PR #${pr.number} to review: ${pr.title}`, url: pr.url })
  for (const run of runs)
    items.push({
      kind: 'deployment',
      text: `Deployment waiting for approval: ${run.name} ${run.head_sha.slice(0, 7)}`,
      url: run.html_url,
    })
  for (const issue of data.issues) {
    const ticket = buildTicket(issue.number, data)
    const isForPerson = String(ticket.waitingOn ?? '').toLowerCase() === 'persona'
    if (isForPerson || isSet(ticket.waitingForHuman)) {
      const why = isSet(ticket.waitingForHuman) ? ticket.waitingForHuman : 'Espera a: Persona'
      items.push({ kind: 'issue', text: `#${issue.number} ${issue.title}: ${why}`, url: issue.url })
    }
  }
  return items
}

export function inboxLines(items) {
  return items.length
    ? items.map((item) => `${item.text}\n  ${item.url}`)
    : ['Nothing waits for you.']
}

export function inbox(io, { args, config }) {
  const data = collect(config, io)
  const runs = ghJson(io, [
    'api',
    `repos/${config.github.repository}/actions/runs?status=waiting`,
  ]).workflow_runs
  const items = buildInbox(data, { runs, account: config.github.account })
  io.log(args.json ? JSON.stringify(items) : inboxLines(items).join('\n'))
}
