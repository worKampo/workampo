// Where the queue is kept: in the root of .work, in the ticket folder. It used to be in the main one.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isAlive } from './agent/agent.mjs'

const QUEUE = 'queue.md'
const LOCK = 'queue.lock'
/** What `pnpm go` itself keeps loose in .work. */
export const OWN_FILES = [QUEUE, LOCK]

// The mark of a console that died is not alive, or not fresh.
function isHeld(path) {
  const held = existsSync(path) && JSON.parse(readFileSync(path, 'utf8'))
  return Boolean(held) && Date.now() - held.at < 3 * 60_000 && isAlive(held.pid)
}

/** Takes the queue for this console, since two never work at once, and gives the path of its file. */
export function takeQueue({ main, dir }) {
  const work = join(dir, '.work')
  mkdirSync(work, { recursive: true })
  const [path, lock] = [join(work, QUEUE), join(work, LOCK)]
  const [oldPath, oldLock] = [join(main, QUEUE), join(main, LOCK)]
  if ([lock, oldLock].some(isHeld)) throw new Error('Ya hay un ticket en marcha en otra consola.')
  const beat = () => writeFileSync(lock, JSON.stringify({ pid: process.pid, at: Date.now() }))
  beat()
  setInterval(beat, 60_000).unref()
  process.on('exit', () => rmSync(lock, { force: true }))

  rmSync(oldLock, { force: true })
  // Copied before it is deleted: a cut in between loses nothing.
  if (existsSync(oldPath) && !existsSync(path)) {
    writeFileSync(path, readFileSync(oldPath, 'utf8'))
    rmSync(oldPath)
  }
  return path
}
