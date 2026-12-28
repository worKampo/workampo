// `pnpm check:repo` in the ticket folder: the rules of the repo, as the CI has them.
import { spawn } from 'node:child_process'
import { cleanEnv } from '../agent/agent.mjs'

const COMMAND = 'pnpm check:repo'

/** What fails, or null. It takes a minute or two, so the console is not blocked meanwhile. */
export function repoErrors(dir, command = COMMAND) {
  const { promise, resolve, reject } = Promise.withResolvers()
  // One line and a shell, as Windows only starts pnpm through it.
  const child = spawn(command, { cwd: dir, shell: true, env: cleanEnv(process.env) })
  let output = ''
  const keep = (data) => {
    output += data
  }
  child.stdout.on('data', keep)
  child.stderr.on('data', keep)
  child.on('error', reject)
  child.on('close', (code) => resolve(code === 0 ? null : failures(output)))
  return promise
}

/** Without the tests that pass, which are hundreds and would hide the one that does not. */
export function failures(output) {
  const left = output.split(/\r?\n/).filter((line) => !/^\s*(?:✔|﹣) /.test(line))
  return left.join('\n').trim().slice(-30_000) || `${COMMAND} failed and said nothing.`
}
