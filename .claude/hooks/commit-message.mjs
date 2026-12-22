// PreToolUse for every agent (project settings): a `git commit` with its message in -m or -F is checked
// with the commit-msg hook's own function before it runs, so a bad subject stops at once and not after
// minutes of pre-commit tests (note 576). With no message at hand (an editor, --amend --no-edit, a
// message built by the shell) it does nothing: the commit-msg hook stays the net.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { commitArgs, messageOf } from '../../scripts/git/commit-command/commit-command.mjs'

let event
try {
  event = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}
const command = event.tool_input?.command ?? ''
// The cheap test first: this hook runs before every shell command.
if (!/\bgit\b[^\n;&|]*\bcommit\b/.test(command)) process.exit(0)

const cwd = event.cwd ?? process.cwd()
const parsed = commitArgs(command)
if (!parsed) process.exit(0)
const message = messageOf(parsed, (file) => readFileSync(resolve(parsed.dir ?? cwd, file), 'utf8'))
if (message === null) process.exit(0)

const { ticketEnv, lintMessage } = await import('../../scripts/git/commit-msg/commit-msg.mjs')
let branch = ''
try {
  branch = execFileSync('git', ['symbolic-ref', '--short', '-q', 'HEAD'], {
    cwd: resolve(cwd, parsed.dir ?? '.'),
    encoding: 'utf8',
  }).trim()
} catch {
  // A detached HEAD or no repo: no ticket, as in the commit-msg hook.
}
const { valid, errors } = await lintMessage(message, { ticket: ticketEnv(branch).TICKET ?? '' })
if (!valid) {
  console.error(
    `Blocked before the pre-commit: the message does not pass commitlint.\n${errors.join('\n')}\nBuild it with pnpm work commit <type> <scope|-> "<subject>" (docs/procedures/work.md#commit).`,
  )
  process.exit(2)
}
