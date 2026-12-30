// The grey line of `pnpm go`, the last one of the console: a symbol that turns and what it does now.
// And how the console writes its times.
const FRAMES = [...'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏']
const GREY = 90
// Down to the end: a line that a narrower window broke in two goes whole.
const CLEAR = '\x1b[J'
const HIDE = '\x1b[?25l'
const SHOW = '\x1b[?25h'
// The symbol and its space, and the last column: a line that wraps could not be written over.
const MARGIN = 3

/** 08:12 */
export const timeOf = (date) => date.toTimeString().slice(0, 5)
/** lunes 28 dic 2026 */
export const dayOf = (date) => {
  const how = { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }
  return date.toLocaleDateString('es', how).replace(/,| de/g, '')
}

/** What has ended: 40 s · 24 min · 1 h 5 min */
export function duration(ms) {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return `${Math.floor(ms / 1000)} s`
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

/** What is still running, as a clock: 0:05 · 12:40 · 1:02:40 */
function clock(ms) {
  const seconds = Math.floor(ms / 1000)
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60]
  const two = (number) => String(number).padStart(2, '0')
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(seconds % 60)}`
}

/** Where it does not fit, what it does is cut: never the phase nor the times. */
export function statusText({ phase, now }, width = Number.POSITIVE_INFINITY) {
  const { name, since, doing, doingSince } = phase
  const head = `${name} (${clock(now - since)})`
  if (!doing) return head
  const time = doingSince === undefined ? '' : ` (${clock(now - doingSince)})`
  const what = [...doing.replace(/\p{Cc}/gu, ' ')]
  const room = width - head.length - time.length - ' · '.length
  if (what.length <= room) return `${head} · ${what.join('')}${time}`
  if (room < 2) return head
  const cut = what.slice(0, room - 1).join('')
  return `${head} · ${cut.trimEnd()}…${time}`
}

/**
 * Draws the line on a real console. The cursor always waits at its start, so each turn writes only
 * the symbol, and the text is written again only when it changes: it never blinks.
 */
export function createLine({ out, write }) {
  const grey = (text) => `\x1b[${GREY}m${text}\x1b[0m`
  let turn = 0
  let drawn = null
  let isHidden = false
  const symbol = () => FRAMES[turn % FRAMES.length]
  const erase = () => {
    if (drawn !== null) write(`\r${CLEAR}`)
    drawn = null
  }
  return {
    erase,
    /** `textFor` gives the text for a width. */
    draw(textFor) {
      const width = Math.max(0, (out.columns || 80) - MARGIN)
      const text = [...textFor(width)].slice(0, width).join('')
      if (text === drawn) return
      write(`${isHidden ? '' : HIDE}\r${grey(`${symbol()} ${text}`)}${CLEAR}\r`)
      isHidden = true
      drawn = text
    },
    turn() {
      turn++
      if (drawn !== null) write(`${grey(symbol())}\r`)
    },
    /** Leaves the console as it was. */
    close() {
      erase()
      if (isHidden) write(SHOW)
      isHidden = false
    },
  }
}
