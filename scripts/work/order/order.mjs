// `pnpm work order` (ticket 403): the path of the MVP at a glance, read only. The order is the one
// `start`, `next` and the board use (ADR-0094): readPrdOrder and the order of the sub-issues.
import { readBoardCards } from '../board/board-cards.mjs'
import { trustedAuthors } from '../github-cli.mjs'
import { LANES } from '../lanes/lanes.mjs'
import { readOpenBlockers } from './readers.mjs'
import { readSubIssueCards } from './sub-issues.mjs'
import { readPrdOrder } from './ticket-order.mjs'

const ACTIVE = ['Define', 'Build', 'Review']
const SHOWN_PRDS = 2
const TITLE_WIDTH = 40
const LISTED = 10
const EXCEPTION = 'Excepción al orden'

const shortTitle = (title) =>
  title.length > TITLE_WIDTH ? `${title.slice(0, TITLE_WIDTH - 1)}…` : title
const prdName = (title) => title.replace(/^\[PRD\]\s*/, '')
const numbers = (list) => list.map((n) => `#${n}`).join(', ')

// The board column of every card by issue number; null (and a warning) when the board cannot be read.
function readColumns(io, { config }) {
  try {
    return new Map(readBoardCards(io, { config }).cards.map((c) => [c.number, c.column]))
  } catch (error) {
    io.warn(`the board cannot be read: ${error.message}`)
    return null
  }
}

// The jq condition of a comment written by the person or the agents' App: a public repo lets anyone comment.
const trusted = (config) =>
  trustedAuthors(config)
    .map(
      (a) =>
        `(.user.login == ${JSON.stringify(a.login)} and .user.type == ${JSON.stringify(a.type)})`,
    )
    .join(' or ')

function hasException(io, { config, number }) {
  return (
    io
      .run('gh', [
        'api',
        '--paginate',
        `repos/${config.github.repository}/issues/${number}/comments`,
        '--jq',
        `.[] | select(.body | test("^[# ]*${EXCEPTION}")) | select(${trusted(config)}) | .id`,
      ])
      .trim() !== ''
  )
}

function ticketOf(io, { config, columns, sub }) {
  const closed = sub.state !== 'open'
  const column = columns ? columns.get(sub.number) || 'Backlog' : null
  const blockedBy =
    closed || sub.blocked === 0 ? [] : readOpenBlockers(io, { config, number: sub.number })
  return {
    number: sub.number,
    title: sub.title ?? '',
    size: sub.size ?? null,
    closed,
    started: !closed && ACTIVE.includes(column),
    column,
    toRefine: !closed && (!sub.size || sub.pending === true),
    blockedBy,
  }
}

function prdView(io, { config, prd, subs, columns }) {
  const tickets = subs.map((sub) => ticketOf(io, { config, columns, sub }))
  return {
    number: prd.number,
    title: prdName(prd.title),
    milestone: prd.milestone,
    blockedBy: prd.outsideBlockers,
    closed: tickets.filter((t) => t.closed).length,
    total: tickets.length,
    exception: hasException(io, { config, number: prd.number }),
    tickets,
  }
}

function ticketLines(tickets) {
  const done = tickets.filter((t) => t.closed)
  const open = tickets.filter((t) => !t.closed)
  const width = Math.min(TITLE_WIDTH, Math.max(0, ...open.map((t) => t.title.length)))
  const lines = done.length ? [`  ${done.map((t) => `✓ #${t.number}`).join('  ')}`] : []
  for (const t of open) {
    const status = t.toRefine ? 'falta refinar' : (t.column ?? '?')
    const blocked = t.blockedBy.length ? `  ⧗ bloqueado por ${numbers(t.blockedBy)}` : ''
    lines.push(
      `  ${t.started ? '▶' : ' '} #${t.number}  ${shortTitle(t.title).padEnd(width)}  ${(t.size ?? '—').toUpperCase()}  ${status}${blocked}`,
    )
  }
  return lines
}

function header(prd, { first }) {
  const exception = prd.exception ? ' · excepción: va antes' : ''
  const blocked = prd.blockedBy.length ? ` · ⧗ bloqueado por ${numbers(prd.blockedBy)}` : ''
  return `${first ? `${prd.milestone || 'Sin hito'} · ` : ''}PRD #${prd.number} ${prd.title} (${prd.closed}/${prd.total})${exception}${blocked}`
}

function listOf(open) {
  if (!open.length) return 'ningún ticket abierto'
  const head = open.slice(0, LISTED).map((n) => `#${n}`)
  return `${head.join(', ')}${open.length > LISTED ? `, … (+${open.length - LISTED})` : ''}`
}

const LANE_TITLES = { technical: 'Carril técnico', product: 'Carril de producto' }

function render({ lanes, post, unordered }) {
  const lines = []
  for (const { lane, shown, rest, restToRefine } of lanes) {
    if (!shown.length && !rest.length) continue
    lines.push(LANE_TITLES[lane])
    for (const [i, prd] of shown.entries()) {
      lines.push(header(prd, { first: i === 0 }), ...ticketLines(prd.tickets))
    }
    if (rest.length) {
      lines.push(
        `Siguientes PRD: ${rest.map((n) => `#${n}`).join(' → ')}${restToRefine.length ? `  (sin refinar: ${restToRefine.map((n) => `#${n}`).join(', ')})` : ''}`,
      )
    }
  }
  if (post) {
    lines.push('Post-MVP:')
    for (const p of post) lines.push(`  PRD #${p.number} ${p.title} (${p.closed}/${p.total})`)
  }
  if (!lanes.some((l) => l.shown.length || l.rest.length) && !post)
    lines.push('No hay PRD abiertos.')
  if (unordered.length)
    lines.push(
      `Sin orden: ${unordered.map((p) => `PRD #${p.number} ${p.title}: ${listOf(p.open)}`).join(' · ')}`,
    )
  return lines.join('\n')
}

// One lane's MVP path (like `next`: Post-MVP when the lane has no open MVP PRD) and its Post-MVP chain.
function readLane(io, { config, lane, args, columns }) {
  const { chain } = readPrdOrder(io, { config, lane })
  const mvp = chain.filter((p) => p.milestone === 'MVP')
  const postMvp = chain.filter((p) => p.milestone !== 'MVP')
  const path = mvp.length ? mvp : postMvp.filter((p) => p.milestone === 'Post-MVP')
  const inPath = new Set(path.map((p) => p.number))
  const withOutside = (p) => ({ ...p, outsideBlockers: p.by.filter((n) => !inPath.has(n)) })
  const subsOf = (prd) => readSubIssueCards(io, { config, prd: prd.number })
  const onlyPost = args.postMvp && !args.all
  const shownPrds = onlyPost ? [] : path.slice(0, args.all ? undefined : SHOWN_PRDS)
  const restPrds = onlyPost || args.all ? [] : path.slice(SHOWN_PRDS)
  return {
    lane,
    shown: shownPrds.map((p) =>
      prdView(io, { config, prd: withOutside(p), subs: subsOf(p), columns }),
    ),
    rest: restPrds.map((p) => p.number),
    restToRefine: restPrds.filter((p) => !subsOf(p).length).map((p) => p.number),
    // With no MVP PRD open in the lane, --all already prints its Post-MVP chain whole.
    post: postMvp.filter((p) => !(args.all && !mvp.length && inPath.has(p.number))),
    subsOf,
  }
}

export function order(io, { args, config }) {
  const columns = readColumns(io, { config })
  const lanes = LANES.map((lane) => readLane(io, { config, lane, args, columns }))
  const { unordered } = readPrdOrder(io, { config })
  const posts = lanes.flatMap((l) => l.post.map((p) => ({ p, subsOf: l.subsOf })))
  const view = {
    lanes: lanes.map(({ lane, shown, rest, restToRefine }) => ({
      lane,
      shown,
      rest,
      restToRefine,
    })),
    post: args.postMvp
      ? posts.map(({ p, subsOf }) => {
          const subs = subsOf(p)
          return {
            number: p.number,
            title: prdName(p.title),
            closed: subs.filter((s) => s.state !== 'open').length,
            total: subs.length,
          }
        })
      : null,
    unordered: unordered.map((p) => ({
      number: p.number,
      title: prdName(p.title),
      open: lanes[0]
        .subsOf(p)
        .filter((s) => s.state === 'open')
        .map((s) => s.number),
    })),
  }
  if (view.post && args.all && !view.post.length) view.post = null
  io.log(args.json ? JSON.stringify(view) : render(view))
}
