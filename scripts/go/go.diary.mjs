// The ticket's one comment: its state, its plan and its diary, the same text the console shows.
// The agent writes only two local files; the times and the GitHub writes are ours.
import { hideNoEntra } from '../lib/no-entra/no-entra.mjs'

const MARKER = /^<!-- pnpm-go (.*) -->/
const MARKS = ['✓', '◆', '✗', '■']
const COLORS = { '✓': 32, '◆': '30;103', '✗': 33, '■': '97;41', '▶': 36 }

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

/** { done, all }: the steps of a plan with their [x], and all of them. */
export function planSteps(plan) {
  const steps = plan.match(/^\s*(?:- )?\[[ x]\]/gim) ?? []
  return { done: steps.filter((step) => /x/i.test(step)).length, all: steps.length }
}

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

export function colored(entry) {
  const color = COLORS[textOf(entry)[0]]
  return process.stdout.isTTY && color ? `\x1b[${color}m${entry}\x1b[0m` : entry
}

/** Opens the ticket's comment, or starts one: { state, entries, add, sync }. */
export async function openDiary({ gh, ticket, own, branch, files, log, now }) {
  const kept = own && parseComment(own.body)
  const state = kept?.state ?? { status: 'empieza', branch, interventions: 0, since: now() }
  const entries = kept?.entries ?? []
  let { id, body: saved } = own ?? {}
  let known = new Set(entries.map(textOf))
  if (kept?.plan && !files.read('plan.md')) files.write('plan.md', kept.plan)

  const add = (mark, text) => {
    const entry = `${now().toTimeString().slice(0, 5)} ${mark} ${text}`
    entries.push(entry)
    log(colored(entry))
  }
  let shown = '0 de 0'
  const showPlan = (plan) => {
    const { done, all } = planSteps(plan)
    const progress = `${done} de ${all}`
    if (progress !== shown) log(shown === '0 de 0' ? `\n${plan}\n` : `      ${progress} pasos`)
    shown = progress
  }
  /** Writes what changed, if anything did, and gives the agent's new entries. */
  const sync = async ({ isWriting } = {}) => {
    const text = files.read('diary.md')
    // While the agent writes, its last line may be a half one: it counts with its line break.
    const whole = isWriting ? text.slice(0, text.lastIndexOf('\n') + 1) : text
    const fresh = parseEntries(whole).filter((entry) => !known.has(entry))
    for (const entry of fresh) {
      known.add(entry)
      add(entry[0], entry.slice(1).trim())
    }
    const plan = files.read('plan.md').trim()
    showPlan(plan)
    const body = renderComment({ state, plan, entries })
    if (body !== saved) id = await gh.saveComment({ number: ticket.number, id, body })
    saved = body
    return fresh
  }
  // What a cut left unsent is sent; from here on a repeated line is a new one.
  if (files.read('diary.md')) await sync()
  files.remove('diary.md')
  known = new Set()
  return { state, entries, add, sync }
}
