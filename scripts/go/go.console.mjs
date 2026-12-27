// What `pnpm go` shows: lines that stay, and below them a grey one that says what it is doing now.
// Without a real console there are no colours and nothing is redrawn: only a line now and then.
const COLORS = { '✓': 32, '◆': 33, '!': 33, '✗': 31, '■': '97;41', '▶': 36 }
const GREY = 90
const BOLD = 1
const ERASE = '\r\x1b[2K'
const QUIET = 5 * 60_000
const BUILDING = 'Construyendo'

/** 40 s · 24 min · 1 h 5 min */
export function duration(ms) {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return `${Math.floor(ms / 1000)} s`
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export function createConsole({ out = process.stdout, now = Date.now } = {}) {
  const paint = (text, color) => (out.isTTY ? `\x1b[${color}m${text}\x1b[0m` : text)
  // { name, since, doing, toldAt } of the phase under way.
  let phase = null
  let step = null
  // A console that fails to paint never stops the work.
  out.on?.('error', () => {})
  const write = (text) => {
    try {
      out.write(text)
    } catch {}
  }
  const status = () => {
    const parts = [phase.name, phase.name === BUILDING && step, duration(now() - phase.since)]
    return [...parts, phase.doing].filter(Boolean).join(' · ')
  }
  const draw = () => {
    if (!phase || !out.isTTY) return
    // Cut to the width: a line that wraps could not be erased.
    const text = [...status().replace(/\p{Cc}/gu, ' ')].slice(0, (out.columns || 80) - 1).join('')
    write(`${ERASE}${paint(text, GREY)}`)
  }
  const print = (text) => {
    write(`${phase && out.isTTY ? ERASE : ''}${text}\n`)
    draw()
  }
  const note = (text) => print(paint(text, GREY))
  const tick = () => {
    if (out.isTTY) return draw()
    if (!phase || now() - phase.toldAt < QUIET) return
    phase.toldAt = now()
    print(status())
  }
  setInterval(tick, 1000).unref()

  return {
    log: print,
    note,
    tick,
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
        before.doing = doing
        draw()
        return name
      }
      if (before && out.isTTY) write(ERASE)
      phase = null
      const ended = before && `${before.name} · ${duration(now() - before.since)}`
      const begun = name && [name, doing].filter(Boolean).join(' · ')
      if (out.isTTY) ended && note(ended)
      else if (ended || begun) print([ended, begun].filter(Boolean).join(' → '))
      if (name) phase = { name, doing, since: now(), toldAt: now() }
      draw()
      return before?.name ?? null
    },
    doing(text) {
      if (phase) phase.doing = text
      draw()
    },
    /** Which step of the plan it is on: only shown while it builds. */
    step({ done, all }) {
      step = all ? `paso ${Math.min(done + 1, all)} de ${all}` : null
    },
  }
}
