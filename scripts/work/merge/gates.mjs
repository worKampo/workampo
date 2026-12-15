// `pnpm work merge`: each gate's reading, as the lines of what is missing (empty when it passes).
import { matchesGlob } from 'node:path/posix'
import { criticalFiles } from '../../lib/critical-paths.mjs'
import { passText } from '../review/clean/clean.mjs'

// Merge's own gates: a PR that changes them would set the rules of its own merge, so the person merges it.
export const OWN_GATES = [
  '.github/rulesets/**',
  'scripts/work/merge/**',
  '.github/workflows/**',
  '.github/codeql/**',
  'scripts/checks/**',
  'scripts/work/review/**',
  'scripts/lib/critical-paths.mjs',
  'docs/procedures/critical-paths.md',
]
// The switch of the no-customers mode lives in this file, under this key.
const SWITCH_FILE = 'project.yaml'
const SWITCH_KEY = 'noCustomers'

const PASSED = ['success', 'neutral', 'skipped']
const SIZES = ['S', 'M']

export function sizeGate(size) {
  if (SIZES.includes(size)) return []
  if (size === '?')
    return [
      'Ticket size: no size: label could be read (the head branch must be a ticket branch of this repo); lo fusiona la persona.',
    ]
  return [`Ticket size: size:${size}, not S or M; lo fusiona la persona.`]
}

// Every check run completed as passed and the newest status of every context `success`; pending
// counts as not green, and so does a head with no check at all or without a context the ruleset
// of master requires (`required`). GitHub enforces those rules too (master-checks has no bypass);
// this gate is a second guard.
export function ciGate({ runs, statuses, sha, required = [] }) {
  const latest = new Map()
  for (const s of statuses) if (!latest.has(s.context)) latest.set(s.context, s)
  if (!(runs.length || latest.size))
    return [`CI is not green at ${sha.slice(0, 7)}: no check has run yet.`]
  const failing = [
    ...runs
      .filter((r) => !(r.status === 'completed' && PASSED.includes(r.conclusion)))
      .map((r) => `${r.name} (${r.status === 'completed' ? r.conclusion : r.status})`),
    ...[...latest.values()]
      .filter((s) => s.state !== 'success')
      .map((s) => `${s.context} (${s.state})`),
    ...required
      .filter((context) => !(runs.some((r) => r.name === context) || latest.has(context)))
      .map((context) => `${context} (missing)`),
  ]
  return failing.length ? [`CI is not green at ${sha.slice(0, 7)}: ${failing.join(', ')}.`] : []
}

// The ruleset's strict policy (the branch up to date with its base), which the App's bypass skips
// too; `behind` is null when the compare could not be read.
export function behindGate({ behind, base }) {
  if (behind === null)
    return [`Could not compare the head with ${base}: merge it when the compare reads.`]
  if (behind === 0) return []
  return [
    `The head is behind ${base} by ${behind} commits: merge ${base} into the branch first (no rebase, no force push).`,
  ]
}

export function threadsGate({ threads, number }) {
  if (!threads.length) return []
  return [
    `Unanswered reviewer threads (${threads.length}), answer them with pnpm work review ${number} --reply:`,
    ...threads.map((t) => `  ${t.id} ${t.where} · ${t.by} · ${t.severity}`),
  ]
}

// The alerts as `openAlerts` gives them: a list, or the text of why they could not be read.
export function codeqlGate(alerts) {
  if (typeof alerts === 'string') return [alerts]
  if (!alerts.length) return []
  return [`Open CodeQL alerts (${alerts.length}):`, ...alerts.map((a) => `  ${a}`)]
}

// Only the App's own comment with the current head counts: a push after the pass needs a new one.
export function passGate({ comments, app, sha, number }) {
  const text = passText(sha)
  const has = comments.some(
    (c) => c.user?.login === app && c.user?.type === 'Bot' && c.body === text,
  )
  if (has) return []
  return [
    `No reviewer pass at the head ${sha.slice(0, 7)}: after a clean pass of the reviewer subagent, pnpm work review ${number} --reviewer-clean.`,
  ]
}

// Whether a file's patch adds or removes a line that names the switch; no patch counts as changed.
function changesSwitch(patch) {
  const lines = (patch ?? '').split('\n')
  const start = lines.findIndex((line) => line.startsWith('@@'))
  if (start < 0) return true
  return lines.slice(start).some((line) => /^[-+]/.test(line) && line.includes(SWITCH_KEY))
}

export function ownGateFiles({ files, patchOf }) {
  return files.filter((file) =>
    file === SWITCH_FILE
      ? changesSwitch(patchOf(file))
      : OWN_GATES.some((glob) => matchesGlob(file, glob)),
  )
}

// Level 1 critical paths and merge's own gates; a comment-only change of a critical file does not count.
export function diffGate({ files, paths, patchOf }) {
  const { level1 } = criticalFiles({ files, paths, patchOf })
  const own = ownGateFiles({ files, patchOf })
  return [
    ...(level1.length
      ? [`The diff touches level 1 critical paths; lo fusiona la persona: ${level1.join(', ')}`]
      : []),
    ...(own.length
      ? [`The diff touches merge's own gates; lo fusiona la persona: ${own.join(', ')}`]
      : []),
  ]
}
