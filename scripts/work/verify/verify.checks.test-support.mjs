import assert from 'node:assert/strict'
import { slashes } from '../_shared/work-test-support.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'

export const joined = (io) => io.calls.map((call) => slashes(call.join(' ')))
export const said = (io) => [...io.output, ...io.warnings].join('\n')
// verify never creates, switches or resets the ticket folder.
export const movesFolder = (io) =>
  joined(io).filter((c) => /^git (-C \S+ )?(worktree add|checkout|clean|switch|reset)( |$)/.test(c))

// Nothing ran: no install, build, migration, seed, server, delete or write.
export const untouched = (io) => {
  assert.ok(
    !io.calls.some(([command]) => ['pnpm', 'node'].includes(command)),
    joined(io).join('\n'),
  )
  assert.deepEqual([io.removed, io.spawned, io.writes], [[], [], {}])
  assert.deepEqual(movesFolder(io), [])
}

// `pnpm work run`: the same check on the folder it is launched from, with no ticket.
export const runArgs = (flags) => ({
  args: { command: 'run', numbers: [], ...flags },
  config: CONFIG,
})
