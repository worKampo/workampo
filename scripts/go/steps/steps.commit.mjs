// What a commit of a ticket needs while its plan has open steps: to say its own, and a new line in
// the diary when it ends one. Without a plan in `.work/<number>/` nothing is asked.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEntries } from '../go.diary.mjs'
import { committedSteps, planSteps, stepsOf } from './steps.mjs'

function git(dir, ...args) {
  try {
    return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch {
    return null
  }
}

// The lines of the diary each step had when it was committed. One is new while no step that is still
// committed has it, and a step made again keeps its own: neither depends on where HEAD is.
function readDiary({ read, named, committed }) {
  const told = JSON.parse(read('step-diary.json') || '{}')
  const used = committed.flatMap((number) => told[number] ?? [])
  // Also what was sent when resuming, before its commit was made (go.diary.mjs).
  const entries = parseEntries(`${read('diary-sent.md')}\n${read('diary.md')}`)
  const fresh = entries.filter((entry) => !used.includes(entry))
  const isTold = fresh.length > 0 || named.some((number) => told[number])
  for (const number of named) told[number] = [...new Set([...(told[number] ?? []), ...fresh])]
  return { told, isTold }
}

/** Why the commit cannot be made, for the agent to read, or null. */
export function stepProblem({ dir, ticket, message }) {
  const path = (name) => join(dir, '.work', String(ticket), name)
  const read = (name) => (existsSync(path(name)) ? readFileSync(path(name), 'utf8') : '')
  const { steps, all } = planSteps(read('plan.md'))
  if (!all || git(dir, 'rev-parse', '--verify', '--quiet', 'MERGE_HEAD')) return null

  const committed = committedSteps({ dir, ref: 'HEAD' }) ?? []
  // What `pnpm go` counts as done, so that a mark made by hand is not enough.
  const kept = read('steps.json') && JSON.parse(read('steps.json')).done
  const isDone = ({ number, isMarked }) =>
    committed.includes(number) || (kept ? kept.includes(number) : isMarked)
  const open = steps.filter((step) => !isDone(step))
  const left = `Steps left:\n${open.map(({ number, text }) => `  ${number}. ${text}`).join('\n')}`
  const named = stepsOf(message)
  const unknown = named.filter((number) => number < 1 || number > all)
  if (unknown.length) return `The plan has ${all} steps, and no step ${unknown.join(', ')}. ${left}`
  if (!open.length) return null
  if (!named.length)
    return `The commit does not say its step. End its message with a line «Step: <number>», or «Step: 2, 3» for several. ${left}`

  if (named.every((number) => committed.includes(number))) return null
  const { told, isTold } = readDiary({ read, named, committed })
  if (!isTold)
    return `The commit ends step ${named.join(', ')}, and .work/${ticket}/diary.md has no new line since the step before. A person reads it live: write there what is finished, then commit again.`
  writeFileSync(path('step-diary.json'), JSON.stringify(told))
  return null
}
