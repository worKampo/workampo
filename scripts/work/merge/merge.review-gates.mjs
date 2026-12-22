// `pnpm work merge`: the gates of the review, each as the lines of what is missing (empty when it
// passes).
import { passText } from '../review/clean/clean.mjs'
import { isCodeRabbit } from '../review/review.reviewers.mjs'

// The review states that decide a reviewer's verdict; a later COMMENTED review does not withdraw it.
const DECIDING = ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED']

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
// `kinds`: the passes required, `null` the plain one, `security` for a level 2 diff (`level2`).
export function passGate({ comments, app, sha, number, level2 = [] }) {
  const kinds = level2.length ? [null, 'security'] : [null]
  const has = (kind) =>
    comments.some(
      (c) => c.user?.login === app && c.user?.type === 'Bot' && c.body === passText(sha, kind),
    )
  return kinds
    .filter((kind) => !has(kind))
    .map((kind) =>
      kind
        ? `No ${kind} reviewer pass at the head ${sha.slice(0, 7)} (level 2 critical paths: ${level2.join(', ')}): after a clean ${kind} pass of the reviewer subagent, pnpm work review ${number} --reviewer-clean ${kind} <the SHA it reviewed>.`
        : `No reviewer pass at the head ${sha.slice(0, 7)}: after a clean pass of the reviewer subagent, pnpm work review ${number} --reviewer-clean <the SHA it reviewed>.`,
    )
}

// CodeRabbit reviewed the PR (a review or a review comment), and no reviewer's latest verdict asks
// for changes.
export function reviewsGate({ reviews, comments, number }) {
  const missing = []
  if (!(reviews.some(isCodeRabbit) || comments.some(isCodeRabbit)))
    missing.push(
      `No CodeRabbit review on PR #${number}: wait for it with pnpm work review ${number} --wait; a PR it does not review lo fusiona la persona.`,
    )
  const verdicts = new Map()
  for (const r of reviews.toSorted((a, b) => a.id - b.id))
    if (DECIDING.includes(r.state)) verdicts.set(r.user?.login, r.state)
  const requesting = [...verdicts].filter(([, state]) => state === 'CHANGES_REQUESTED')
  if (requesting.length)
    missing.push(`Changes requested by ${requesting.map(([login]) => login).join(', ')}.`)
  return missing
}
