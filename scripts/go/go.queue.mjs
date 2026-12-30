// What was asked of `pnpm go` and which ticket is next. queue.md keeps only the request, never each
// ticket's state: that is read from GitHub, so the two cannot disagree.
export const USAGE = `Uso:
  pnpm go 412              un ticket
  pnpm go 412 685 413      una lista, en ese orden
  pnpm go prd 11           un PRD entero, en el orden de sus tickets
  pnpm go                  sigue lo que se cortó
  pnpm go --new 326        cambia una cola a medias por otra`

const number = (text) => {
  if (!/^#?[1-9]\d*$/.test(text)) throw new Error(`"${text}" no es un número de ticket.\n${USAGE}`)
  return Number(text.replace('#', ''))
}

/** { request: null | { prd } | { tickets }, isNew } from the command line. */
export function parseArgs(argv) {
  const isNew = argv.includes('--new')
  const words = argv.filter((word) => word !== '--new')
  if (words[0] === 'prd' ? words.length !== 2 : isNew && !words.length) throw new Error(USAGE)
  if (words[0] === 'prd') return { request: { prd: number(words[1]) }, isNew }
  return { request: words.length ? { tickets: [...new Set(words.map(number))] } : null, isNew }
}

export const nameOf = (request) =>
  request.prd ? `PRD #${request.prd}` : request.tickets.map((n) => `#${n}`).join(' ')

/**
 * How a run begins: what it was asked and what is already done. A list says each of its tickets
 * once, with its box, as a plan; it is never written again.
 */
export function showStart(view, { request, tickets, left, past }) {
  if (request.prd || tickets.length < 2) {
    view.log(request.prd ? nameOf(request) : `Ticket ${nameOf(request)}`)
    for (const { number } of past) view.entry(`✓ #${number} hecho`)
    return
  }
  const box = ({ number }) => (left.includes(number) ? '[ ]' : '[✓]')
  view.gap()
  view.title('Tickets')
  view.log(tickets.map((t) => `${box(t)} #${t.number} ${t.title}`).join('\n'))
  view.gap()
}

export const writeQueue = (request) =>
  `Cola de \`pnpm go\`: la escribe el programa. Borrarla no pierde trabajo.\n\n${nameOf(request)}\n`

export function readQueue(text) {
  const line = text?.trim().split('\n').at(-1) ?? ''
  const numbers = [...line.matchAll(/#(\d+)/g)].map((m) => Number(m[1]))
  if (!numbers.length) return null
  return line.startsWith('PRD') ? { prd: numbers[0] } : { tickets: numbers }
}

/** The rest of a ticket that was too big goes right behind it; a PRD reads its own order. */
export function insertAfter(request, { ticket, rest }) {
  if (request.prd || request.tickets.includes(rest)) return request
  return { tickets: request.tickets.flatMap((n) => (n === ticket ? [n, rest] : [n])) }
}

/** Those left to do with the rest of a split ticket, which GitHub has not been asked for yet. */
export function addRest(waiting, { ticket, rest }) {
  const added = { number: rest, title: `Lo que queda de #${ticket}` }
  return waiting.flatMap((t) => (t.number === ticket ? [t, added] : [t]))
}

// Why a ticket is not for this run, or null. `skipped` holds the ones this run already gave up on.
function reasonToSkip(ticket, skipped) {
  if (skipped.has(ticket.number)) return skipped.get(ticket.number)
  if (ticket.labels.includes('owner:product')) return 'lo hace product'
  if (/^Pendiente de refinar(?!: nada)/.test(ticket.body)) return 'está sin definir'
  if (ticket.blockedBy.length)
    return `depende de ${ticket.blockedBy.map((n) => `#${n}`).join(', ')}, sin hacer`
  return null
}

/**
 * The one place that decides the next ticket, whatever list it comes from: { next, skips, waiting },
 * `waiting` being those that can be done, with the next one.
 * `tickets`: { number, title, state, labels, body, blockedBy } in order, blockedBy only the open
 * ones. `isUnended` is one that the deploy closed before `pnpm go` could end it.
 */
export function nextTicket(tickets, skipped = new Map()) {
  const open = tickets.filter((t) => t.state === 'open' || t.isUnended)
  const waiting = open.filter((t) => !reasonToSkip(t, skipped))
  const skips = open
    .filter((t) => !waiting.includes(t))
    .map((t) => ({ number: t.number, title: t.title, why: reasonToSkip(t, skipped) }))
  return { next: waiting[0] ?? null, skips, waiting }
}

/** How many of them will be done, also those that only wait for another of the queue. */
export function countPlanned(tickets, skipped) {
  let left = tickets
  for (let count = 0; ; count++) {
    const { next } = nextTicket(left, skipped)
    if (!next) return count
    left = left
      .filter((t) => t !== next)
      .map((t) => ({ ...t, blockedBy: t.blockedBy.filter((n) => n !== next.number) }))
  }
}
