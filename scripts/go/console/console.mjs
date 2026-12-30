// What `pnpm go` shows: lines that stay, and below them a grey one that says what it is doing now.
// Without a real console there are no colours and nothing is redrawn: only a line now and then.
import { createLine, dayOf, duration, statusText, timeOf } from './console.line.mjs'
import { wrap } from './console.wrap.mjs'

const COLORS = { '✓': 32, '◆': 33, '!': 33, '✗': 31, '■': '97;41' }
const GREY = 90
const BOLD = 1
const QUIET = 5 * 60_000
const TURN = 100
// Always short: one as wide as the console would break when it is made narrower.
const RULER = '─'.repeat(40)

/** 3 · 3 y 4 · 3, 4 y 5 */
const listed = (numbers) =>
  numbers.length === 1
    ? `${numbers[0]}`
    : `${numbers.slice(0, -1).join(', ')} y ${numbers[numbers.length - 1]}`

export function createConsole({ out = process.stdout, now = Date.now } = {}) {
  const paint = (text, color) => (out.isTTY ? `\x1b[${color}m${text}\x1b[0m` : text)
  // { name, since, doing, doingSince, toldAt, isTold } of the phase under way.
  let phase = null
  // Blank lines are only asked for, and go before what is written next, also the grey line: `blanks`
  // are those already there, so asking twice never adds up. Nothing goes above the first line.
  let blanks = Number.POSITIVE_INFINITY
  let wanted = 0
  let day = null
  // The notes that are said only once for each ticket.
  const said = new Set()
  // A console that fails to paint never stops the work.
  out.on?.('error', () => {})
  const write = (text) => {
    try {
      out.write(text)
    } catch {}
  }
  const line = createLine({ out, write })
  const status = (width) => statusText({ phase, now: now() }, width)
  const missingBlanks = () => '\n'.repeat(Math.max(0, wanted - blanks))
  const draw = () => {
    if (!phase || !out.isTTY) return
    const missing = missingBlanks()
    if (missing) {
      line.erase()
      write(missing)
      blanks = wanted
    }
    line.draw(status)
  }
  // Without the last column: some consoles would leave a blank line after a full one.
  const fitted = (text) => (out.isTTY ? wrap(text, (out.columns || 80) - 1) : text)
  const print = (text) => {
    line.erase()
    write(`${missingBlanks()}${fitted(text)}\n`)
    blanks = 0
    wanted = 0
    draw()
  }
  const gap = (lines = 1) => {
    wanted = Math.max(wanted, lines)
    draw()
  }
  const note = (text) => print(paint(text, GREY))
  /** Before a line with its time: the new date, when the day has changed since the last one. */
  const dated = () => {
    const today = dayOf(new Date(now()))
    if (day && day !== today) note(today)
    day = today
  }
  /** Each ticket of a queue and its summary: the only places with two blank lines above. */
  const part = (text) => {
    gap(2)
    dated()
    print(paint(`${text} ${RULER}`, BOLD))
    gap()
  }
  const timed = (text) => {
    dated()
    note(`${timeOf(new Date(now()))} ${text}`)
  }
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
    /** A grey line that stays, with its time. `isOnce`: not again in the same ticket. */
    note(text, { isOnce } = {}) {
      if (isOnce && said.has(text)) return
      if (isOnce) said.add(text)
      timed(text)
    },
    tick,
    /** The cursor always comes back, however it ends. */
    close() {
      phase = null
      line.close()
    },
    /** A blank line before what comes next. */
    gap: () => gap(),
    /** How a run begins. */
    header(text) {
      const date = new Date(now())
      day = dayOf(date)
      print(`${paint(text, BOLD)}   ${paint(`${day}, ${timeOf(date)}`, GREY)}`)
    },
    /** Where a ticket of a queue begins. */
    place({ at, all }) {
      said.clear()
      part(`Ticket ${at}/${all}`)
    },
    /** What goes before the summary. `ms`: what the whole run took. */
    finished: ({ done, all, ms }) => part(`Terminados ${done}/${all} (${duration(ms)})`),
    title: (text) => print(paint(text, BOLD)),
    /** Of which ticket is what comes below: in grey, as it only places it. */
    origin: note,
    /** The steps in their two groups: the one that is not being done now goes in grey. */
    steps({ building, delivery, isDelivering }) {
      const groups = isDelivering
        ? [paint(building, GREY), delivery]
        : [building, paint(delivery, GREY)]
      print(groups.join('\n'))
    },
    /**
     * A line of the ticket: only its icon has colour, so the text reads on any background, and only
     * when it says how something went. The one that begins a step is bold.
     */
    entry(entry) {
      const [, time = '', mark, text] = entry.match(/^([0-9]{2}:[0-9]{2} )?(\S+)([\s\S]*)$/)
      if (time) dated()
      if (/^[▶▷] Paso \d/.test(`${mark}${text}`)) return print(paint(entry, BOLD))
      const color = COLORS[mark]
      const strong = text.replace(/^ DECISIÓN/, (word) => paint(word, BOLD))
      const indent = `\n${' '.repeat(time.length)}`
      print(`${time}${color ? paint(mark, color) : mark}${strong.replaceAll('\n', indent)}`)
    },
    /** The short line of what has just been closed: one step, or several done together. */
    closed({ numbers, since }) {
      const isOne = numbers.length === 1
      const which = `${isOne ? 'Paso' : 'Pasos'} ${listed(numbers)} ${isOne ? 'terminado' : 'terminados'}`
      const time = since === undefined ? '' : ` (${duration(now() - since)})`
      if (phase) phase.isTold = true
      timed(`✓ ${which}${time}`)
      gap()
    },
    /** The agent has finished its steps. `since`: when the ticket began. */
    codeDone(since) {
      const [time, long] = [timeOf(new Date(now())), duration(now() - since)]
      gap()
      this.entry(`${time} ✓ Código terminado (${long}) · empieza la entrega`)
      gap()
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
      const ended = before && `${before.name} (${duration(now() - before.since)})`
      const begun = name && [name, doing].filter(Boolean).join(' · ')
      // When a step has closed in it, how long it took is already said.
      if (out.isTTY) ended && !before.isTold && note(ended)
      else if (ended || begun) print([ended, begun].filter(Boolean).join(' → '))
      if (name) phase = { name, doing, since: now(), toldAt: now() }
      else line.close()
      draw()
      return before?.name ?? null
    },
    /** Another phase begins, its time from zero, while what it does goes on: it leaves no line. */
    rename(name) {
      if (!phase) return
      const before = phase.name
      Object.assign(phase, { name, since: now(), toldAt: now(), isTold: false })
      if (out.isTTY) draw()
      else print(`${before} → ${name}`)
    },
    /** `since`: when it began, to say how long it takes. */
    doing(text, since) {
      if (phase) Object.assign(phase, { doing: text, doingSince: since })
      draw()
    },
  }
}
