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
  parentOf,
  progressSource,
  readComments,
  ticketFromBranch,
  trustedAuthors,
  tryRun,
} from '../github-cli.mjs'
import { LANES, laneOfPrd, readFolders } from '../lanes/lanes.mjs'
import { readOpenPrds } from '../order/readers.mjs'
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
  'lane',
]
const short = (t) => ({
  ...Object.fromEntries(KEYS.map((k) => [k, t[k]])),
  pr: t.pr && { number: t.pr.number, ci: t.pr.ci },
})
const json = ({ data, tickets, folders }) =>
  JSON.stringify({
    boardRead: !!data.board,
    tickets: tickets.map(short),
    folders: folders.map(({ name, ticket }) => ({ name, ticket })),
  })

const LANE_TITLES = { technical: 'Carril técnico', product: 'Carril de producto' }
const MISSING = 'falta: pnpm work start crea la carpeta'

// The lane of each ticket is its PRD's: a PRD that cannot be read, or no PRD, is the product lane.
function withLanes(io, { tickets, data, config }) {
  let prds = []
  try {
    prds = readOpenPrds(io, { config })
  } catch {}
  return tickets.map((ticket) => {
    const issue = data.issues.find((i) => i.number === ticket.number) ?? { number: ticket.number }
    const prd = prds.find((p) => p.number === parentOf(io, { issue, config }))
    return { ...ticket, lane: laneOfPrd(prd) }
  })
}

function folderState(branch, ticket) {
  if (ticket) return `#${ticket}`
  return branch === null ? MISSING : 'libre'
}

function lanesText(tickets, folders) {
  const groups = LANES.map((lane) => {
    const own = tickets.filter((t) => t.lane === lane)
    return [LANE_TITLES[lane], ...(own.length ? own.map((t) => `  ${statusLine(t)}`) : ['  —'])]
  })
  const held = folders.map(
    ({ name, branch, ticket }) => `  ${name}: ${folderState(branch, ticket)}`,
  )
  return [...groups.flat(), 'Carpetas de ticket', ...held].join('\n')
}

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
  let folders = []
  try {
    folders = readFolders(io, { config })
  } catch {}
  if (!args.numbers.length) {
    const tickets = withLanes(io, { tickets: activeTickets(data), data, config })
    if (args.json) return io.log(json({ data, tickets, folders }))
    io.log(lanesText(tickets, folders))
    return
  }
  for (const number of args.numbers) ensureIssue(io, { number, data })
  const tickets = withLanes(io, {
    tickets: args.numbers.map((number) => buildTicket(number, data)),
    data,
    config,
  })
  if (args.json) return io.log(json({ data, tickets, folders }))
  const body = (number) => data.issues.find((issue) => issue.number === number).body
  io.log(tickets.map((t) => statusDetail(t, body(t.number))).join('\n\n'))
}
