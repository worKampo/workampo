// `pnpm check:repo` in the ticket folder: the rules of the repo, as the CI has them.
import { spawn } from 'node:child_process'
import { cleanEnv, killTree } from '../agent/agent.mjs'

const COMMAND = 'pnpm check:repo'
const LIMIT = 15 * 60_000

/**
 * What fails, or null. It takes a minute or two, so the console is not blocked meanwhile; one that
 * hangs is cut at `limit`, and that is what fails.
 */
export function repoErrors(dir, { command = COMMAND, limit = LIMIT } = {}) {
  const { promise, resolve, reject } = Promise.withResolvers()
  const child = spawn(command, {
    // One line and a shell, as Windows only starts pnpm through it.
    ...{ cwd: dir, shell: true, env: cleanEnv(process.env) },
    // Elsewhere killTree needs it to be a group of its own.
    detached: process.platform !== 'win32',
  })
  let output = ''
  const keep = (data) => {
    output += data
  }
  child.stdout.on('data', keep)
  child.stderr.on('data', keep)
  const timer = setTimeout(() => {
    keep(`\n${command} did not end in ${limit / 60_000} minutes and was cut.`)
    killTree(child.pid)
  }, limit)
  child.on('error', (error) => {
    clearTimeout(timer)
    reject(error)
  })
  child.on('close', (code) => {
    clearTimeout(timer)
    resolve(code === 0 ? null : failures(output))
  })
  return promise
}

/** Without the tests that pass, which are hundreds and would hide the one that does not. */
export function failures(output) {
  const left = output.split(/\r?\n/).filter((line) => !/^\s*(?:✔|﹣) /.test(line))
  return left.join('\n').trim().slice(-30_000) || `${COMMAND} failed and said nothing.`
}
