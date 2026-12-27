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
  /** Where it does not fit, what it does is cut: never the phase, the step nor the times. */
  const status = (width = Number.POSITIVE_INFINITY) => {
    const { name, since, doing, doingSince } = phase
    const parts = [name, name === BUILDING && step, duration(now() - since)]
    const head = parts.filter(Boolean).join(' · ')
    if (!doing) return head
    const time = doingSince === undefined ? '' : ` · ${duration(now() - doingSince)}`
    const what = [...doing.replace(/\p{Cc}/gu, ' ')]
    const room = width - head.length - time.length - ' · '.length
    if (what.length <= room) return `${head} · ${what.join('')}${time}`
    return room < 2
      ? head
      : `${head} · ${what
          .slice(0, room - 1)
          .join('')
          .trimEnd()}…${time}`
  }
  const draw = () => {
    if (!phase || !out.isTTY) return
    // A line that wraps could not be erased.
    const width = (out.columns || 80) - 1
    write(`${ERASE}${paint([...status(width)].slice(0, width).join(''), GREY)}`)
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
        Object.assign(before, { doing, doingSince: undefined })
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
