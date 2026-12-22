// The commit-msg hook: commitlint with the ticket of the branch, so a missing or wrong `Refs: #<n>`
// fails at commit time and not only in check:pr, where fixing it means rewriting history (#198).
// lintMessage is the one check of a message: this hook, `pnpm work commit` before the pre-commit and
// the agents' hook before a `git commit -m` all call it (#576).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import lint from '@commitlint/lint'
import load from '@commitlint/load'
import { branchTicket } from '../../checks/context/context.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))

// Off a ticket branch (master, renovate/*, a detached HEAD) TICKET stays unset, as before.
export function ticketEnv(branch) {
  const ticket = branchTicket(branch)
  return ticket ? { TICKET: String(ticket) } : {}
}

// symbolic-ref also names a branch with no commits yet; a detached HEAD has no branch.
export function currentBranch(run = execFileSync) {
  try {
    return run('git', ['symbolic-ref', '--short', '-q', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

let config
/**
 * commitlint.config.mjs over `message`, with `ticket` (the branch's number, or '' off a ticket
 * branch) for its Refs rule. Returns { valid, errors: ['<rule>: <message>'] }. Lines starting with
 * `#` are git's comments, as in the message file of an editor.
 */
export async function lintMessage(message, { ticket = '' } = {}) {
  config ??= await load({}, { cwd: ROOT })
  const rules = { ...config.rules, 'refs-ticket': [2, 'always', ticket] }
  const result = await lint(message, rules, {
    plugins: config.plugins,
    parserOpts: { ...config.parserPreset?.parserOpts, commentChar: '#' },
    ignores: config.ignores,
    defaultIgnores: config.defaultIgnores,
  })
  return { valid: result.valid, errors: result.errors.map((e) => `${e.name}: ${e.message}`) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { TICKET = '' } = ticketEnv(currentBranch())
  const { valid, errors } = await lintMessage(readFileSync(process.argv[2], 'utf8'), {
    ticket: TICKET,
  })
  if (!valid) {
    for (const error of errors) console.error(`✖ ${error}`)
    console.error('Write the message with pnpm work commit, which checks it before the pre-commit.')
    process.exit(1)
  }
}
