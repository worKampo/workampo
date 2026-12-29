// The ticket's one comment: its state, its plan and its diary, the same text the console shows.
// The agent writes only two local files; the times and the GitHub writes are ours.
import { hideNoEntra } from '../lib/no-entra/no-entra.mjs'
import { agentPlan, countSteps, fullPlan, planText } from './steps/steps.count.mjs'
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

/** Something found and fixed. The diaries from before said it as «✗ … → corregido». */
export const isFixEntry = (entry) => /^(?:✓ Corregido\b|✗[\s\S]*→ corregido)/i.test(textOf(entry))

export function parseComment(body) {
  const [, plan = '', diary = ''] = body.split(/^### (?:Plan|Diario)\s*$/m)
  const entries = diary
    .trim()
    .replaceAll('  \n', '\n')
    .split(/\n(?=[0-9]{2}:[0-9]{2} )/)
  const state = JSON.parse(body.match(MARKER)[1])
  return { state, plan: agentPlan(plan.trim()), entries: entries.filter(Boolean) }
}

export function renderComment({ state, plan, entries }) {
  const diary = entries.join('\n').replaceAll('\n', '  \n')
  const head = `**Estado:** ${state.status} · rama \`${state.branch}\``
  const text = `${head}\n\n### Plan\n\n${plan}\n\n### Diario\n\n${diary}`
  return `<!-- pnpm-go ${JSON.stringify(state)} -->\n${hideNoEntra(text)}\n`
}

export const isGoComment = (comment, app) =>
  comment.user?.login === app && MARKER.test(comment.body ?? '')

// What the ticket is about and its plan, once each and before any line of the diary.
function createIntro({ files, view, count, state }) {
  const shown = {}
  /** Shows what is new, and gives the steps as they are now. */
  return () => {
    const steps = count()
    // With its plan the first step begins: until then it was only being prepared.
    if (steps.all && state.status === 'preparando') {
      state.status = 'construyendo'
      view.rename('Construyendo')
    }
    const block = (title, text) => {
      if (!text || shown[title]) return
      shown[title] = true
      view.gap()
      view.title(title)
      view.log(text.replace(/\n\s*\n\s*\n/g, '\n\n'))
      view.gap()
    }
    block('De qué trata', files.read('about.md').trim())
    block('Plan', steps.text?.intro)
    if (steps.text && !shown.steps) {
      shown.steps = true
      view.gap()
      view.steps({ ...steps.text, isDelivering: steps.isCodeDone })
      view.gap()
    }
    return steps
  }
}

// The diaries from before said it as «Paso 2 de 5».
const isStep = (entry, number) => new RegExp(`^[▶▷] Paso ${number}(?:/| de )`).test(textOf(entry))

/** Opens the ticket's comment, or starts one. */
export async function openDiary({ gh, ticket, own, branch, files, folder, view, now }) {
  const kept = own && parseComment(own.body)
  const start = { status: 'empieza', branch, interventions: 0, since: now(), settled: 0 }
  const state = kept?.state ?? start
  const entries = kept?.entries ?? []
  // The entries whose ■ the person already knows of. It is saved, so that a cut loses none.
  state.settled ??= entries.length
  // Where the agent's ■ still pending are. The program's own only say why it stopped.
  const pending = () =>
    [...entries.keys()].filter(
      (at) =>
        at >= state.settled && textOf(entries[at]).startsWith('■') && !state.ownStops?.includes(at),
    )
  const textsAt = (places) => [...new Set(places.map((at) => textOf(entries[at])))]
  const blocked = () => textsAt(pending())
  /** What was still missing when it last stopped. */
  const blockedBefore = () => textsAt(state.blockedBy ?? [])
  /** `asks`: what the agent said is missing, if that is what stops it. */
  const stop = ({ message, asks }) => {
    state.blockedBy = pending()
    if (!asks) {
      state.ownStops = [...(state.ownStops ?? []), entries.length]
      add('■', message)
    }
    // Stopped for something else, a ■ of the agent still has to stop it once the rest is done.
    if (asks || !state.blockedBy.length)
      Object.assign(state, { settled: entries.length, ownStops: [] })
  }
  let { id, body: saved } = own ?? {}
  let known = new Set(entries.map(textOf))
  if (kept?.plan && !files.read('plan.md')) files.write('plan.md', kept.plan)
  const track = trackSteps({ files, folder, state, isNew: !own })
  const count = () => {
    track()
    const plan = files.read('plan.md')
    const texts = { plan: fullPlan(plan, state), text: planText(plan, state) }
    return { ...countSteps(plan, state), ...texts }
  }
  const showIntro = createIntro({ files, view, count, state })
  let isBegun = false
  // What was done before is marked in the plan: only what closes from here on is told.
  let { done, isCodeDone } = count()
  // { number, since } of the step under way.
  let current = null

  const stamp = (mark, text) => `${now().toTimeString().slice(0, 5)} ${mark} ${text}`
  const keep = (mark, text) => {
    const entry = stamp(mark, text)
    entries.push(entry)
    return entry
  }
  const add = (mark, text) => view.entry(keep(mark, text))
  /** Its line goes first, right under the title: then the plan, and what a cut left unsent. */
  const begin = async () => {
    const { all } = count()
    const how = all ? `Se retoma: ${done.length} de ${all} pasos` : 'Se retoma'
    add('▶', own ? how : 'Empieza')
    showIntro()
    await sendUnsent()
    isBegun = true
  }
  const close = (numbers) => {
    const since = numbers.includes(current?.number) ? current.since : undefined
    view.closed({ numbers, since })
  }
  /** Each step is said once in the comment, and again in the console after a cut. */
  const beginStep = ({ number, text, isOwn }, all) => {
    const line = [isOwn ? '▷' : '▶', `Paso ${number}/${all}: ${text}`]
    const isSaid = entries.some((entry) => isStep(entry, number))
    view.gap()
    view.entry(isSaid ? stamp(...line) : keep(...line))
    current = { number, since: now() }
  }
  /** Writes what changed, if anything did, with the agent's new entries. */
  const sync = async ({ isWriting } = {}) => {
    const steps = showIntro()
    const closed = steps.done.filter((number) => !done.includes(number))
    const isNext = isBegun && steps.next && steps.next.number !== current?.number
    const text = files.read('diary.md')
    // While the agent writes, its last line may be a half one: it counts with its line break, or
    // when its step is over.
    const isHalf = isWriting && !closed.length && !isNext
    const whole = isHalf ? text.slice(0, text.lastIndexOf('\n') + 1) : text
    const fresh = parseEntries(whole).filter((entry) => !known.has(entry))
    for (const entry of fresh) {
      known.add(entry)
      add(entry[0], entry.slice(1).trim())
    }
    done = steps.done
    if (closed.length) close(closed)
    if (steps.isCodeDone && !isCodeDone) {
      view.codeDone(new Date(state.since))
      view.rename('Preparando la entrega')
    }
    // An undone commit opens its step again: it is being built, not delivered.
    if (!steps.isCodeDone && isCodeDone) view.rename('Construyendo')
    isCodeDone = steps.isCodeDone
    if (isNext) beginStep(steps.next, steps.all)
    const body = renderComment({ state, plan: steps.plan, entries })
    if (body !== saved) id = await gh.saveComment({ number: ticket.number, id, body })
    saved = body
  }
  // What a cut left unsent is sent; from here on a repeated line is a new one.
  const sendUnsent = async () => {
    const unsent = files.read('diary.md')
    if (unsent) {
      await sync()
      // Their step may have no commit yet: the check of each commit still counts these lines.
      files.write('diary-sent.md', `${files.read('diary-sent.md')}${unsent}\n`)
    }
    files.remove('diary.md')
    known = new Set()
  }
  return { state, entries, blocked, blockedBefore, stop, begin, add, sync }
}
