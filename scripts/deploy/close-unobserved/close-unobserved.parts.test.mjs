import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closeUnobserved } from './close-unobserved.mjs'

// A merge can be one of several PRs of its ticket: while another is open, the ticket stays open.

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const FROM = 'ffffffffffffffffffffffffffffffffffffffff'
const BOT = { login: 'github-actions[bot]', type: 'Bot' }

// openPrs: number -> the open PR of the ticket's branch, or an Error when the read fails.
function fakeIo(issues, openPrs = {}) {
  const calls = []
  const io = {
    openPr: (number) => {
      calls.push({ command: 'openPr', number })
      if (openPrs[number] instanceof Error) throw openPrs[number]
      return openPrs[number] ?? null
    },
    authors: [BOT],
    log: () => {},
    warn: () => {},
    run: () => 'docs: x (#60)\n\nRefs: #50\nRefs: #51\n',
    issue: (number) => ({ html_url: `https://github.com/o/r/issues/${number}`, ...issues[number] }),
    comments: () => [],
    comment: (number) => calls.push({ command: 'comment', number }),
    close: (number, reason) => calls.push({ command: 'close', number, reason }),
    moveToDone: (number) => calls.push({ command: 'moveToDone', number }),
  }
  return { io, calls }
}

const of = (calls, command) => calls.filter((c) => c.command === command).map((c) => c.number)

const LAST_PR = { number: 77, url: 'https://github.com/o/r/pull/77', ref: 'feature/51-x' }
const writes = (calls) => calls.filter((c) => /^(comment|close|moveToDone)$/.test(c.command))

test('a ticket whose last PR is still open stays open: no comment, no close, no card move', async () => {
  const { io, calls } = fakeIo(
    { 50: { state: 'open', labels: [] }, 51: { state: 'open', labels: [{ name: 'size:M' }] } },
    { 51: LAST_PR },
  )
  const messages = []
  io.log = (text) => messages.push(text)
  assert.deepEqual(await closeUnobserved({ sha: SHA, from: FROM }, io), [])
  assert.deepEqual(of(calls, 'close'), [50])
  assert.deepEqual(
    writes(calls).filter((c) => c.number === 51),
    [],
  )
  assert.match(messages.join('\n'), /#51.*open PR.*pull\/77/)
})

test('an open PR that cannot be read closes nothing and fails the ticket', async () => {
  const { io, calls } = fakeIo(
    { 50: { state: 'open', labels: [] }, 51: { state: 'open', labels: [] } },
    { 51: new Error('HTTP 502') },
  )
  assert.deepEqual(await closeUnobserved({ sha: SHA, from: FROM }, io), [51])
  assert.deepEqual(
    writes(calls).filter((c) => c.number === 51),
    [],
  )
  assert.deepEqual(of(calls, 'close'), [50])
})

test('the open PR is read before any write, and not for a closed ticket', async () => {
  const { io, calls } = fakeIo({ 50: { state: 'closed' }, 51: { state: 'open' } })
  assert.deepEqual(await closeUnobserved({ sha: SHA, from: FROM }, io), [])
  assert.deepEqual(of(calls, 'openPr'), [51])
  const index = (command) => calls.findIndex((c) => c.command === command && c.number === 51)
  assert.ok(index('openPr') < index('comment'))
})
