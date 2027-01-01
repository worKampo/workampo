import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseFlags, SERVERS, serverOf } from './dev.mjs'

test('no two servers share an address, a port, or data in the same folder', () => {
  const servers = Object.values(SERVERS)
  const ports = servers.flatMap((s) => [s.port, s.vite, s.inspector, s.bo, s.boInspector])
  assert.equal(new Set(ports).size, ports.length)
  assert.equal(new Set(servers.map((s) => s.host)).size, servers.length)
  assert.notEqual(SERVERS.ticket.data, SERVERS.agent.data)
  assert.ok(![8788, 8789, 8798].some((port) => ports.includes(port)), 'the e2e suites use them')
})

test('each folder has its server, and the agent its own in any of them', () => {
  assert.equal(serverOf({ dir: 'a', main: 'a' }), SERVERS.main)
  assert.equal(serverOf({ dir: 'b', main: 'a' }), SERVERS.ticket)
  assert.equal(serverOf({ dir: 'b', main: 'a', isAgent: true }), SERVERS.agent)
})

test('a flag written wrong is refused, so it is never taken for keeping the data', () => {
  assert.throws(() => parseFlags(['--frsh']), /--frsh/)
  assert.deepEqual(parseFlags(['--live']), { fresh: false, live: true, agent: false, stop: false })
})
