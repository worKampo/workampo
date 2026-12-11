import { activeTickets, buildTicket, collect, ensureIssue, statusLine } from '../board.mjs'
import { actor, PROGRESS_FILE, tryRun } from '../github-cli.mjs'
import { readingBlock } from '../reading/reading.mjs'
import { putOnBranch, ticketFolderState } from '../ticket-folder/ticket-folder.mjs'
import { parseIssueNumber } from '../work-args.mjs'

export function refHas(io, { branch, file }) {
  return [branch, `origin/${branch}`].some(
    (ref) => tryRun(io, { command: 'git', args: ['cat-file', '-e', `${ref}:${file}`] }) !== null,
  )
}

export function resumeSummary(ticket, extraFiles) {
  const where = ticket.progressSource ?? PROGRESS_FILE
  const progress = ticket.progress
    ? ticket.progress
        .trim()
        .split(/\r?\n/)
        .map((line) => `   ${line}`)
        .join('\n')
    : '   (none found)'
  return [
    'Reading order (docs/procedures/progress.md):',
    '1. AGENTS.md',
    `2. ${where}:`,
    progress,
    `3. Issue #${ticket.number} ${ticket.title}: ${ticket.url}`,
    `4. ${extraFiles.length ? extraFiles.join(', ') : 'No .work/tasks.md or .work/plan.md on the branch'}`,
    '',
    `Continue from Next: ${ticket.next ?? '—'}`,
  ].join('\n')
}

export async function resume(io, { args, config }) {
  const data = collect(config, io)
  let [number] = args.numbers
  if (!number) {
    const tickets = activeTickets(data)
    if (!tickets.length) return io.log('Nothing in progress to resume.')
    io.log(tickets.map(statusLine).join('\n'))
    if (!io.isInteractive) return io.log('\nRun: pnpm work resume <n>')
    number = parseIssueNumber(await io.prompt('Ticket to resume: '))
  }
  ensureIssue(io, { number, data })
  const ticket = buildTicket(number, data)
  if (!ticket.branch) throw new Error(`#${number} has no branch yet: pnpm work start ${number}`)
  // The `ticket` folder goes on the branch, never the current one (ADR-0093). Checked also when the
  // current folder is on it: that may be the main folder, which must go back to master.
  const folder = ticketFolderState(io, { branch: ticket.branch, config })
  if (folder.current !== ticket.branch) {
    putOnBranch(folder, { branch: ticket.branch, act: actor(args, io) })
    io.log(`The ticket folder ${folder.dir} is on ${ticket.branch}: open the session there.`)
  }
  const extraFiles = ['.work/tasks.md', '.work/plan.md'].filter((file) =>
    refHas(io, { branch: ticket.branch, file }),
  )
  const labels = data.issues.find((issue) => issue.number === number)?.labels
  io.log(`${resumeSummary(ticket, extraFiles)}\n\n${readingBlock(io, { labels, dir: folder.dir })}`)
}
