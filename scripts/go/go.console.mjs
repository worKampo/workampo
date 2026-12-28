// What `pnpm go` shows: lines that stay, and below them a grey one that says what it is doing now.
// Without a real console there are no colours and nothing is redrawn: only a line now and then.
import { createLine, duration, statusText } from './go.console.line.mjs'

const COLORS = { '✓': 32, '◆': 33, '!': 33, '✗': 31, '■': '97;41', '▶': 36 }
const GREY = 90
const BOLD = 1
const QUIET = 5 * 60_000
const BUILDING = 'Construyendo'
const TURN = 100

export function createConsole({ out = process.stdout, now = Date.now } = {}) {
  const paint = (text, color) => (out.isTTY ? `\x1b[${color}m${text}\x1b[0m` : text)
  // { name, since, doing, doingSince, toldAt } of the phase under way.
  let phase = null
  let step = null
  // A console that fails to paint never stops the work.
  out.on?.('error', () => {})
  const write = (text) => {
    try {
      out.write(text)
    } catch {}
  }
  const line = createLine({ out, write })
  const status = (width) => {
    const shownStep = phase.name === BUILDING && step
    return statusText({ phase, step: shownStep, now: now() }, width)
  }
  const draw = () => {
    if (phase && out.isTTY) line.draw(status)
  }
  const print = (text) => {
    line.erase()
    write(`${text}\n`)
    draw()
  }
  const note = (text) => print(paint(text, GREY))
  const tick = () => {
    if (out.isTTY) {
      line.turn()
      return draw()
    }
    if (!phase || now() - phase.toldAt < QUIET) return
    phase.toldAt = now()
    print(status())
  }
  setInterval(tick, out.isTTY ? TURN : 1000).unref()

  return {
    log: print,
    note,
    tick,
    /** The cursor always comes back, however it ends. */
    close() {
      phase = null
      line.close()
    },
    title: (text) => print(paint(text, BOLD)),
    /** A line of the ticket: only its icon has colour, so the text reads on any background. */
    entry(entry) {
      const [, time = '', mark, text] = entry.match(/^([0-9]{2}:[0-9]{2} )?(\S+)([\s\S]*)$/)
      const color = COLORS[mark]
      const strong = text.replace(/^ DECISIÓN/, (word) => paint(word, BOLD))
      const indent = `\n${' '.repeat(time.length)}`
      print(`${time}${color ? paint(mark, color) : mark}${strong.replaceAll('\n', indent)}`)
    },
    /** Begins a phase, or ends the last with null, and gives the name of the one before. */
    phase(name, doing = null) {
      const before = phase
      if (before?.name === name) {
        Object.assign(before, { doing, doingSince: undefined })
        draw()
        return name
      }
      phase = null
      const ended = before && `${before.name} · ${duration(now() - before.since)}`
      const begun = name && [name, doing].filter(Boolean).join(' · ')
      if (out.isTTY) ended && note(ended)
      else if (ended || begun) print([ended, begun].filter(Boolean).join(' → '))
      if (name) phase = { name, doing, since: now(), toldAt: now() }
      else line.close()
      draw()
      return before?.name ?? null
    },
    /** `since`: when it began, to say how long it takes. */
    doing(text, since) {
      if (phase) Object.assign(phase, { doing: text, doingSince: since })
      draw()
    },
    /** Which step of the plan it is on: only shown while it builds. */
    step({ next, all }) {
      step = all ? `paso ${next?.number ?? all} de ${all}` : null
    },
  }
}
