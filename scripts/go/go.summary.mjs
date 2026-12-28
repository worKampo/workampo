// How a queue ends: what was done, what was decided without the person and what was left, and why.
import { duration } from './go.console.line.mjs'

/** «1 decisión», «3 decisiones»: `words` are the singular and the plural. */
export const counted = (count, words) => `${count} ${count === 1 ? words[0] : words[1]}`
export const INTERVENTIONS = ['intervención', 'intervenciones']

/** `end` is what `runQueue` gives. One ticket that ends well has said it all in its last line. */
export function summarize(view, { end, ms }) {
  const { results, skips, isBroken, failure } = end
  const isWhole = !skips.length && !failure && results.every((r) => r.outcome === 'done')
  if (isWhole && !results.length) view.log('No queda nada por hacer.')
  if (isWhole && results.length < 2) return

  view.ruler('Resumen')
  view.log(`Tiempo total: ${duration(ms)}`)
  for (const { number, outcome, interventions, why, decisions } of results) {
    const mark = outcome === 'done' ? '✓' : '■'
    view.entry(`${mark} #${number} · ${counted(interventions, INTERVENTIONS)}`)
    if (why) view.log(`  ${why}`)
    for (const decision of decisions) view.entry(decision)
  }
  const isTold = (number) => results.some((result) => result.number === number)
  for (const { number, why } of skips)
    if (!isTold(number)) view.log(`  #${number} sin hacer: ${why}`)
  if (failure) view.entry(`✗ ${failure}`)
  if (!isBroken && !failure) return
  view.gap()
  view.log('La cola se para aquí. Cuando esté resuelto: pnpm go')
}
