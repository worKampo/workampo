import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  activeTickets,
  buildTicket,
  collect,
  ensureIssue,
  statusDetail,
  statusLine,
} from '../board/board.mjs'
import { nextStep } from '../board/board.ticket-fields.mjs'
import {
  latestProgress,
  PROGRESS_FILE,
  parentOf,
  progressSource,
  readComments,
  ticketFromBranch,
  trustedAuthors,
  tryRun,
} from '../github-cli/github-cli.mjs'
import { LANES, laneOfPrd, readFolders, readPrdLane } from '../lanes/lanes.mjs'
import { readOpenPrds } from '../order/readers/readers.mjs'
import { HELP } from '../work-args/work-args.mjs'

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
const json = ({ data, tickets, folders, warnings }) =>
  JSON.stringify({
    boardRead: !!data.board,
    tickets: tickets.map(short),
    folders: folders.map(({ name, ticket }) => ({ name, ticket })),
    warnings,
  })

const LANE_TITLES = { technical: 'Carril técnico', product: 'Carril de producto' }
const MISSING = 'falta: pnpm work start crea la carpeta'

const reason = (error) => String(error.message).split(/\r?\n/)[0]
const names = (labels) => (labels ?? []).map((l) => l?.name ?? l)

// The lane of a PRD is its own label; a ticket's is its PRD's, and no PRD is the product lane.
// A read that fails is a warning and the product lane, never silence.
function withLanes(io, { tickets, data, config }) {
  const warnings = []
  const warn = (what, error) => warnings.push(`${what}: ${reason(error)}`)
  let open = []
  try {
    open = readOpenPrds(io, { config })
  } catch (error) {
    warn('Aviso: no se pudieron leer los PRD abiertos, los carriles pueden ser incorrectos', error)
  }
  const laneOf = (ticket) => {
    const issue = data.issues.find((i) => i.number === ticket.number) ?? { number: ticket.number }
    if (names(issue.labels).includes('type:prd')) return laneOfPrd(issue)
    let prd
    try {
      // Strict: only a 404 is "no PRD"; any other failure is a warning, never the product lane in silence.
      prd = parentOf(io, { issue, config, strict: true })
      return readPrdLane(io, { config, prd, openPrds: open })
    } catch (error) {
      const of = prd ? `del PRD #${prd}` : `de #${ticket.number}`
      warn(`Aviso: no se pudo leer el carril ${of}, #${ticket.number} sale en producto`, error)
      return 'product'
    }
  }
  return { tickets: tickets.map((ticket) => ({ ...ticket, lane: laneOf(ticket) })), warnings }
}

function readTicketFolders(io, { config, warnings }) {
  try {
    return readFolders(io, { config })
  } catch (error) {
    warnings.push(`Aviso: no se pudieron leer las carpetas de ticket: ${reason(error)}`)
    return []
  }
}

function folderState(io, { dir, ticket }) {
  if (ticket) return `#${ticket}`
  return io.exists(dir) ? 'libre' : MISSING
}

function lanesText(io, { tickets, folders, warnings }) {
  const groups = LANES.map((lane) => {
    const own = tickets.filter((t) => t.lane === lane)
    return [LANE_TITLES[lane], ...(own.length ? own.map((t) => `  ${statusLine(t)}`) : ['  —'])]
  })
  const held = folders.map((folder) => `  ${folder.name}: ${folderState(io, folder)}`)
  return [...groups.flat(), 'Carpetas de ticket', ...held, ...warnings].join('\n')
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
  if (!args.numbers.length) {
    const lanes = withLanes(io, { tickets: activeTickets(data), data, config })
    const { warnings } = lanes
    const folders = readTicketFolders(io, { config, warnings })
    const { tickets } = lanes
    if (args.json) return io.log(json({ data, tickets, folders, warnings }))
    io.log(lanesText(io, { tickets, folders, warnings }))
    return
  }
  for (const number of args.numbers) ensureIssue(io, { number, data })
  const { tickets, warnings } = withLanes(io, {
    tickets: args.numbers.map((number) => buildTicket(number, data)),
    data,
    config,
  })
  const folders = readTicketFolders(io, { config, warnings })
  if (args.json) return io.log(json({ data, tickets, folders, warnings }))
  const body = (number) => data.issues.find((issue) => issue.number === number).body
  io.log([...tickets.map((t) => statusDetail(t, body(t.number))), ...warnings].join('\n\n'))
}
