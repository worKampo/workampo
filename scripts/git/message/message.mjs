// The title and the text of a commit or a PR: what is known is put right here, never refused later
// (AGENTS.md, «A ticket»). Only the step of the plan is asked for: nobody else knows it.
// As the commit-msg hook: `node scripts/git/message/message.mjs <file>`.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { branchTicket } from '../../checks/pr/pr.context.mjs'
import { stepProblem } from '../../go/steps/steps.commit.mjs'
import { withoutClosing } from '../../lib/closing-keywords/closing-keywords.mjs'
import { hideNoEntra } from '../../lib/no-entra/no-entra.mjs'

const MAX = 72
const TITLE =
  /^((?:build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(?:\([\w./, -]+\))?!?): *(.+)$/i
// Git writes these itself.
const OF_GIT = /^(Merge|Revert|fixup!|squash!|amend!) /
// What `git commit` adds below the message when it opens an editor.
const EDITOR = /^(?=# (?:Please enter|-{8,} >8))/m

/** API, GitHub or I18n keep their capitals; any other first word loses its own. */
const lowerFirst = (text) =>
  /^\p{Lu}[\p{L}]*[\p{Lu}\d]/u.test(text) ? text : text.slice(0, 1).toLowerCase() + text.slice(1)

export function fixTitle(text) {
  const plain = text.replace(/^#+ +/, '').trim().replace(/\s+/g, ' ').replace(/\.+$/, '')
  const title = hideNoEntra(withoutClosing(plain))
  const [, head, what] = title.match(TITLE) ?? []
  return head ? `${head.toLowerCase()}: ${lowerFirst(what)}` : lowerFirst(title)
}

export const isGoodTitle = (title) => TITLE.test(title) && title.length <= MAX

/** The last resort, when nobody writes a better one: whole words, as many as fit. */
export function forceTitle(title, type) {
  let short = TITLE.test(title) ? title : `${type}: ${title}`
  const start = short.indexOf(': ') + 2
  while (short.length > MAX && short.includes(' ', start))
    short = short.slice(0, short.lastIndexOf(' '))
  return short.replace(/[,;:. ]+(?:and|or|the|an?|of|with|to|in|for|by)?$/, '')
}

/** The text names its ticket, and only it, in the one way that does not close it. */
export function fixBody(text, ticket) {
  const body = withoutClosing(hideNoEntra(text))
    .replace(/^Refs:?[ \t]*#(\d+)[ \t]*$\n?/gim, (_, n) =>
      Number(n) === ticket ? '' : `Refs #${n}\n`,
    )
    .trim()
  const isTrailer = /(^|\n)[\w-]+: .+$/.test(body)
  return [body, `Refs: #${ticket}`].filter(Boolean).join(isTrailer ? '\n' : '\n\n')
}

export function fixMessage(message, ticket) {
  const [own, ...editor] = message.split(EDITOR)
  const [first, ...rest] = own.trimStart().split('\n')
  if (!first.trim() || OF_GIT.test(first)) return message
  const text_ = rest.join('\n')
  const body = ticket ? fixBody(text_, ticket) : withoutClosing(hideNoEntra(text_)).trim()
  const text = [fixTitle(first), body].filter(Boolean).join('\n\n')
  return [`${text}\n`, ...editor].join('')
}

if (import.meta.main) {
  const [file] = process.argv.slice(2)
  const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim()
  const ticket = branchTicket(branch)
  const message = fixMessage(readFileSync(file, 'utf8'), ticket)
  writeFileSync(file, message)
  const problem = ticket && !OF_GIT.test(message) && stepProblem({ dir: '.', ticket, message })
  if (problem) {
    console.error(problem)
    process.exitCode = 1
  }
}
