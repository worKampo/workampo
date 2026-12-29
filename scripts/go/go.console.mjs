// What `pnpm go` shows: lines that stay, and below them a grey one that says what it is doing now.
// Without a real console there are no colours and nothing is redrawn: only a line now and then.
import { createLine, duration, statusText } from './go.console.line.mjs'

const COLORS = { '✓': 32, '◆': 33, '!': 33, '✗': 31, '■': '97;41' }
const GREY = 90
const BOLD = 1
const QUIET = 5 * 60_000
const TURN = 100
// Always short: one as wide as the console would break when it is made narrower.
const RULER = '─'.repeat(12)

const timeOf = (date) => date.toTimeString().slice(0, 5)
/** lunes 28 dic 2026 */
const dayOf = (date) => {
  const how = { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }
  return date.toLocaleDateString('es', how).replace(/,| de/g, '')
}

/** 3 · 3 y 4 · 3, 4 y 5 */
const listed = (numbers) =>
  numbers.length === 1
    ? `${numbers[0]}`
    : `${numbers.slice(0, -1).join(', ')} y ${numbers[numbers.length - 1]}`

export function createConsole({ out = process.stdout, now = Date.now } = {}) {
  const paint = (text, color) => (out.isTTY ? `\x1b[${color}m${text}\x1b[0m` : text)
  // { name, since, doing, doingSince, toldAt, isTold } of the phase under way.
  let phase = null
  let step = null
  // A blank line is only asked for, and goes before the next line: so there are never two together,
  // nor one above the grey line.
  let isFirst = true
  let isApart = false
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
  const status = (width) => statusText({ phase, step, now: now() }, width)
  const draw = () => {
    if (phase && out.isTTY) line.draw(status)
  }
  const print = (text) => {
    line.erase()
    write(`${isApart && !isFirst ? '\n' : ''}${text}\n`)
    isFirst = false
    isApart = false
    draw()
  }
  const note = (text) => print(paint(text, GREY))
  /** Before a line with its time: the new date, when the day has changed since the last one. */
  const dated = () => {
    const today = dayOf(new Date(now()))
    if (day && day !== today) note(today)
    day = today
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
    gap() {
      isApart = true
    },
    /** How a run begins. */
    header(text) {
      const date = new Date(now())
      day = dayOf(date)
      print(`${paint(text, BOLD)}   ${paint(`${day}, ${timeOf(date)}`, GREY)}`)
    },
    /** What goes between a ticket and the next: its place in the queue. Its first line has the time. */
    place(text) {
      said.clear()
      isApart = true
      dated()
      note(`${text} ${RULER}`)
    },
    /** What goes before the summary. */
    ruler(text) {
      isApart = true
      dated()
      note(`${RULER} ${text} · ${timeOf(new Date(now()))}`)
    },
    title: (text) => print(paint(text, BOLD)),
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
      isApart = true
    },
    /** The agent has finished its steps. `since`: when the ticket began. */
    codeDone(since) {
      const [time, long] = [timeOf(new Date(now())), duration(now() - since)]
      isApart = true
      this.entry(`${time} ✓ Código terminado (${long}) · empieza la entrega`)
      isApart = true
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
      // When a step has closed in it, how long it took is already said.
      if (out.isTTY) ended && !before.isTold && note(ended)
      else if (ended || begun) print([ended, begun].filter(Boolean).join(' → '))
      if (name) phase = { name, doing, since: now(), toldAt: now() }
      else line.close()
      draw()
      return before?.name ?? null
    },
    /** The phase under way goes on with another name: the same time, and no line of its own. */
    rename(name) {
      if (!phase) return
      const before = phase.name
      phase.name = name
      if (out.isTTY) draw()
      else print(`${before} → ${name}`)
    },
    /** `since`: when it began, to say how long it takes. */
    doing(text, since) {
      if (phase) Object.assign(phase, { doing: text, doingSince: since })
      draw()
    },
    /** Which step of the count it is on. */
    step({ next, done, all }) {
      step = all ? `paso ${next?.number ?? done.length} de ${all}` : null
    },
  }
}
