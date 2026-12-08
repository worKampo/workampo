import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { nextStep } from '../board/ticket-fields.mjs'
import {
  activeTickets,
  buildTicket,
  collect,
  ensureIssue,
  statusDetail,
  statusLine,
} from '../board.mjs'
import {
  latestProgress,
  PROGRESS_FILE,
  progressSource,
  readComments,
  ticketFromBranch,
  trustedAuthors,
  tryRun,
} from '../github-cli.mjs'
import { HELP } from '../work-args.mjs'

const KEYS = [
  'number',
  'title',
  'size',
  'column',
  'step',
  'next',
  'waitingForHuman',
  'openQuestions',
  'done',
  'total',
  'branch',
]
const short = (t) => ({
  ...Object.fromEntries(KEYS.map((k) => [k, t[k]])),
  pr: t.pr && { number: t.pr.number, ci: t.pr.ci },
})
const json = (data, tickets) =>
  JSON.stringify({ boardRead: !!data.board, tickets: tickets.map(short) })

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

export function help(io, config) {
  const lines = [HELP]
  const branch = tryRun(io, { command: 'git', args: ['branch', '--show-current'] })?.trim()
  const number = ticketFromBranch(branch)
  if (number) {
    let progress = io.exists(join(ROOT, PROGRESS_FILE))
      ? io.readFile(join(ROOT, PROGRESS_FILE))
      : null
    let source = ''
    if (!progress) {
      let comment = null
      try {
        const { number: pr } = JSON.parse(io.run('gh', ['pr', 'view', branch, '--json', 'number']))
        comment = latestProgress(
          readComments(io, { repository: config.github.repository, number: pr }),
          trustedAuthors(config),
        )
      } catch {}
      progress = comment?.body ?? null
      if (comment) source = ` (${progressSource(comment, `the PR of ${branch}`)})`
    }
    const next = nextStep(progress)
    lines.push(
      '',
      next
        ? `Ticket #${number} · next: ${next}${source}`
        : `Ticket #${number}: no .work/PROGRESS.md or "Progress" comment with a Next line.`,
    )
  }
  io.log(lines.join('\n'))
}

export function status(io, { args, config }) {
  const data = collect(config, io)
  if (!args.numbers.length) {
    const tickets = activeTickets(data)
    if (args.json) return io.log(json(data, tickets))
    io.log(tickets.length ? tickets.map(statusLine).join('\n') : 'Nothing in progress.')
    return
  }
  for (const number of args.numbers) ensureIssue(io, { number, data })
  const tickets = args.numbers.map((number) => buildTicket(number, data))
  if (args.json) return io.log(json(data, tickets))
  const body = (number) => data.issues.find((issue) => issue.number === number).body
  io.log(tickets.map((t) => statusDetail(t, body(t.number))).join('\n\n'))
}
