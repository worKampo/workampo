// The text of `pnpm work order`: the lanes, their PRDs and tickets as lines.
const TITLE_WIDTH = 40
const LISTED = 10

const shortTitle = (title) =>
  title.length > TITLE_WIDTH ? `${title.slice(0, TITLE_WIDTH - 1)}…` : title
const numbers = (list) => list.map((n) => `#${n}`).join(', ')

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

export function render({ lanes, post, unordered }) {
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
