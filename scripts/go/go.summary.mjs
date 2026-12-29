// How a queue ends: which tickets were done and which were left, and why.

/** «1 decisión», «3 decisiones»: `words` are the singular and the plural. */
export const counted = (count, words) => `${count} ${count === 1 ? words[0] : words[1]}`
export const INTERVENTIONS = ['intervención', 'intervenciones']

/** Every ticket once, { number, title, isDone, why }: those begun, and then those that were not. */
function allTickets({ results, skips, waiting, current, failure }) {
  const begun = results.map((result) => ({ ...result, isDone: result.outcome === 'done' }))
  const cut = waiting.map(({ number, title }) => ({
    ...{ number, title },
    why: number === current ? failure : 'Sin hacer: la cola se paró antes',
  }))
  const left = [...skips.map((skip) => ({ ...skip, why: `Sin hacer: ${skip.why}` })), ...cut]
  return [...begun, ...left.filter(({ number }) => !begun.some((t) => t.number === number))]
}

/** `end` is what `runQueue` gives. One ticket that ends well has said it all in its last line. */
export function summarize(view, { end, ms }) {
  const { isBroken, failure, current } = end
  const isCut = isBroken || Boolean(failure)
  const tickets = allTickets(end)
  const done = tickets.filter((ticket) => ticket.isDone).length
  if (!tickets.length && !isCut) view.log('No queda nada por hacer.')
  if (!isCut && done === tickets.length && done < 2) return

  if (tickets.length) view.finished({ done, all: tickets.length, ms })
  for (const { number, title, isDone, why } of tickets) {
    view.entry(`${isDone ? '✓' : '■'} #${number} ${title}`)
    if (!isDone && why) view.log(`  ${why.replaceAll('\n', '\n  ')}`)
  }
  if (!isCut) return
  view.gap()
  if (failure && !current) view.entry(`✗ ${failure}`)
  view.log('La cola se para aquí. Cuando esté resuelto: pnpm go')
}
