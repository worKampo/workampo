// The ticket's one comment: its state, its plan and its diary, the same text the console shows.
// The agent writes only two local files; the times and the GitHub writes are ours.
import { hideNoEntra } from '../lib/no-entra/no-entra.mjs'
import { trackSteps } from './steps/steps.track.mjs'

const MARKER = /^<!-- pnpm-go (.*) -->/
const MARKS = ['✓', '◆', '✗', '■']

/** The agent's diary file as entries: a mark starts one, an indented line follows it. */
export function parseEntries(text) {
  const entries = []
  for (const line of text.split('\n')) {
    if (MARKS.includes(line.trim()[0])) entries.push(line.trim())
    else if (line.trim() && entries.length) entries[entries.length - 1] += `\n${line.trim()}`
  }
  return entries
}

// "10:02 ✓ text" without its time.
export const textOf = (entry) => entry.replace(/^[0-9]{2}:[0-9]{2} /, '')
export const withMark = (entries, mark) =>
  entries.map(textOf).filter((text) => text.startsWith(mark))

export function parseComment(body) {
  const [, plan = '', diary = ''] = body.split(/^### (?:Plan|Diario)\s*$/m)
  const entries = diary
    .trim()
    .replaceAll('  \n', '\n')
    .split(/\n(?=[0-9]{2}:[0-9]{2} )/)
  const state = JSON.parse(body.match(MARKER)[1])
  return { state, plan: plan.trim(), entries: entries.filter(Boolean) }
}

export function renderComment({ state, plan, entries }) {
  const diary = entries.join('\n').replaceAll('\n', '  \n')
  const head = `**Estado:** ${state.status} · rama \`${state.branch}\``
  const text = `${head}\n\n### Plan\n\n${plan}\n\n### Diario\n\n${diary}`
  return `<!-- pnpm-go ${JSON.stringify(state)} -->\n${hideNoEntra(text)}\n`
}

export const isGoComment = (comment, app) =>
  comment.user?.login === app && MARKER.test(comment.body ?? '')

/** The plan as the console shows it, with its steps numbered. */
export function planText(plan) {
  let step = 0
  return plan.replace(/^ *(?:- )?(\[[ x]\]) *(?:\d+\. )?/gim, (_, box) => `${box} ${++step}. `)
}

// What the ticket is about and its plan, once each and before any line of the diary.
function createIntro({ files, view, track }) {
  const shown = {}
  let start = null
  const release = () => {
    if (start) view.entry(start)
    start = null
  }
  /** Shows what is new, and gives the steps as they are now. */
  const show = () => {
    const steps = track()
    const [about, plan] = ['about.md', 'plan.md'].map((name) => files.read(name).trim())
    view.step(steps)
    const block = (title, text) => {
      if (!text || shown[title]) return
      shown[title] = true
      view.title(title)
      view.log(`${text}\n`)
    }
    block('De qué trata', about)
    block('Plan', steps.all && planText(plan))
    if (Object.keys(shown).length) release()
    return steps
  }
  /** The first line waits until the agent has said what the ticket is about. */
  const hold = (entry) => {
    start = entry
    show()
  }
  return { show, hold, release }
}

/** Opens the ticket's comment, or starts one: { state, entries, blocked, settle, begin, add, sync }. */
export async function openDiary({ gh, ticket, own, branch, files, folder, view, now }) {
  const kept = own && parseComment(own.body)
  const start = { status: 'empieza', branch, interventions: 0, since: now(), settled: 0 }
  const state = kept?.state ?? start
  const entries = kept?.entries ?? []
  // The entries whose ■ the person already knows of. It is saved, so that a cut loses none.
  state.settled ??= entries.length
  const blocked = () => withMark(entries.slice(state.settled), '■')[0]
  const settle = () => {
    state.settled = entries.length
  }
  let { id, body: saved } = own ?? {}
  let known = new Set(entries.map(textOf))
  if (kept?.plan && !files.read('plan.md')) files.write('plan.md', kept.plan)
  const track = trackSteps({ files, folder, state, isNew: !own })
  const intro = createIntro({ files, view, track })
  let isBegun = false

  const keep = (mark, text) => {
    const entry = `${now().toTimeString().slice(0, 5)} ${mark} ${text}`
    entries.push(entry)
    return entry
  }
  const begin = (text) => {
    isBegun = true
    intro.hold(keep('▶', text))
  }
  const add = (mark, text) => {
    const entry = keep(mark, text)
    intro.release()
    view.entry(entry)
  }
  /** What to say of the step that begins now, or null: each is said once, also after a cut. */
  const stepLine = ({ next, all }) => {
    if (!isBegun || state.isBuilt || !next) return null
    const isSaid = entries.some((entry) => textOf(entry).startsWith(`▶ Paso ${next.number} de `))
    return isSaid ? null : `Paso ${next.number} de ${all}: ${next.text}`
  }
  /** Writes what changed, if anything did, with the agent's new entries. */
  const sync = async ({ isWriting } = {}) => {
    const line = stepLine(intro.show())
    const text = files.read('diary.md')
    // While the agent writes, its last line may be a half one: it counts with its line break, or
    // when its step is over.
    const whole = isWriting && !line ? text.slice(0, text.lastIndexOf('\n') + 1) : text
    const fresh = parseEntries(whole).filter((entry) => !known.has(entry))
    for (const entry of fresh) {
      known.add(entry)
      add(entry[0], entry.slice(1).trim())
    }
    if (line) add('▶', line)
    const plan = files.read('plan.md').trim()
    const body = renderComment({ state, plan, entries })
    if (body !== saved) id = await gh.saveComment({ number: ticket.number, id, body })
    saved = body
  }
  // What a cut left unsent is sent; from here on a repeated line is a new one.
  const unsent = files.read('diary.md')
  if (unsent) {
    await sync()
    // Their step may have no commit yet: the check of each commit still counts these lines.
    files.write('diary-sent.md', `${files.read('diary-sent.md')}${unsent}\n`)
  } else track()
  files.remove('diary.md')
  known = new Set()
  return { state, entries, blocked, settle, begin, add, sync }
}
