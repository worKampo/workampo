// What tells the person that a ticket works in staging, or has stopped: a new comment that mentions
// them, because GitHub does not always tell of an edited one. It is never waited for.
import { createHash } from 'node:crypto'
import { hideNoEntra } from '../../lib/no-entra/no-entra.mjs'
import { withMark } from '../go.diary.mjs'
import { isNetwork, publicError, shortError } from '../ticket/ticket.errors.mjs'

const MARKER = /^<!-- pnpm-go-notice (\w+) -->/
const TRIES = 3
/** The agent's file: what to try in staging (AGENTS.md, «A ticket»). */
export const TRY = 'try.md'

/** What a notice is of, or undefined when the comment is not one of ours. */
export const noticeKey = (comment, app) =>
  comment.user?.login === app ? comment.body?.match(MARKER)?.[1] : undefined

const keyOf = (what) => createHash('sha256').update(what).digest('hex').slice(0, 12)
// Only the person is told: any other mention would reach someone who has nothing to do with it.
const withoutMentions = (text) => text.replace(/(?<![\w`])@(?=\w)/g, '@\u200b')

const render = ({ key, account, lines }) =>
  `<!-- pnpm-go-notice ${key} -->\n@${account} ${hideNoEntra(withoutMentions(lines.filter(Boolean).join('\n\n')))}\n`

// Only of staging: no `//` nor `\`. With no gap to fill in, and of no company: it may not be there.
const ADDRESS = /^`?(\/(?!\/|c(?:[/?#`]|$))[^\s`\\<>{}[\]$…]*)`?$/
// With some word after it: why there is none.
const NO_SCREEN = /^\W*sin pantalla que probar\P{L}+\p{L}/iu

/**
 * { path, text, isClear } of try.md: the address of the screen, or null, and the rest as it is.
 * `isClear` when its first line is an address that can be linked, or says why there is no screen.
 */
export function parseTry(text) {
  const [first = '', ...rest] = text.trim().split(/\r?\n/)
  const path = first.trim().match(ADDRESS)?.[1] ?? null
  const isClear = path !== null || NO_SCREEN.test(first)
  return { path, text: (path ? rest.join('\n') : text).trim(), isClear }
}

const NO_ADDRESS = 'No hay una pantalla apuntada para probarlo.'
const addressOf = (path, { staging }) => new URL(path, staging).href

// The points of a list, numbered or not.
const POINT = /^\s*(?:[-*]|\d+[.)]) /
const DECISION = /^(?:\s*\d+[.)])?\W*◆/

// A decision goes with the lines that follow it, until a blank one or the next point.
function withoutDecisions(text) {
  let isDecision = false
  const kept = text.split(/\r?\n/).filter((line) => {
    if (DECISION.test(line)) isDecision = true
    else if (!line.trim() || POINT.test(line)) isDecision = false
    return !isDecision
  })
  return kept
    .join('\n')
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim()
}

/** What the console says to try: as the notice, without the decisions, which its diary has above. */
export function tryText({ files, person }) {
  const { path, text, isClear } = parseTry(files.read(TRY))
  const what = withoutDecisions(text)
  if (path) return `Para probarlo: ${addressOf(path, person)}\n${what}`.trim()
  // Why there is no screen is one line, also when it was written in several.
  if (isClear) return what.split(/\n\s*(?:\n|(?:[-*]|\d+[.)]) )/)[0].replace(/\s*\n\s*/g, ' ')
  return what ? `Para probarlo:\n${what}` : NO_ADDRESS
}

function workingLines({ files, diary, person }) {
  const { path, text } = parseTry(files.read(TRY))
  // A ticket built before try.md existed still says what it does and what it decided.
  const decisions = withMark(diary.entries, '◆').map((entry) => `- ${entry.replace(/\n/g, '\n  ')}`)
  const known = text || [files.read('about.md').trim(), decisions.join('\n')].join('\n\n').trim()
  return [
    '**ya funciona en staging.**',
    path && `Pruébalo en ${addressOf(path, person)}`,
    !path && !text && NO_ADDRESS,
    known,
    `Lo que veas mal va a los hallazgos, en #${person.findings}, o a un ticket nuevo si es grave.`,
  ]
}

const stoppedLines = (why) => [
  '**este ticket se ha parado:**',
  why,
  'Cuando esté resuelto: `pnpm go`',
]

/**
 * Posts it unless it is what the last notice already said: the ticket itself is where that is read,
 * so a cut neither loses one nor repeats it. A failure is only told.
 */
async function send(job, { what, lines }) {
  const { gh, ticket, person, view, sleep } = job
  const key = keyOf(what)
  const body = render({ key, account: person.account, lines })
  for (let run = 1; ; run++)
    try {
      if ((await gh.lastNotice(ticket.number)) === key) return
      await gh.saveComment({ number: ticket.number, body })
      return
    } catch (error) {
      if (run === TRIES)
        return view.entry(`! No he podido avisar en el ticket: ${shortError(error)}`)
      await sleep(15_000)
    }
}

export const noticeWorking = (job) => send(job, { what: 'staging', lines: workingLines(job) })

/** `error`: what stopped it. When GitHub does not answer there is no way to tell. */
export async function noticeStopped(job, error) {
  if (isNetwork(error)) return
  // The same things missing are the same stop, in whatever order they are said.
  const what = error.asks ? [...error.asks].sort().join(' · ') : shortError(error)
  await send(job, { what: `stopped: ${what}`, lines: stoppedLines(publicError(error)) })
}
