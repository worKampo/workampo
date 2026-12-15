import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closeUnobserved } from './close-unobserved.mjs'

// Ticket 496, E5: the staging job leaves open a ticket whose issue carries the label `pr:more`: the
// merge was one PR of several. The labels come as the issues REST endpoint returns them.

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

test('E5: a ticket with pr:more stays open and does not move to Done; one without it closes', async () => {
  const { io, calls } = fakeIo({
    50: { state: 'open', labels: [{ name: 'size:L' }, { name: 'pr:more' }] },
    51: { state: 'open', labels: [{ name: 'size:M' }] },
  })
  assert.deepEqual(await closeUnobserved({ sha: SHA, from: FROM }, io), [])
  assert.deepEqual(of(calls, 'close'), [51])
  assert.deepEqual(of(calls, 'moveToDone'), [51])
  assert.ok(!of(calls, 'comment').includes(50))
})

test('E5: a ticket with pr:more is not a failure of the job', async () => {
  const { io } = fakeIo({
    50: { state: 'open', labels: [{ name: 'pr:more' }] },
    51: { state: 'closed', labels: [] },
  })
  const messages = []
  io.log = (text) => messages.push(text)
  assert.deepEqual(await closeUnobserved({ sha: SHA, from: FROM }, io), [])
  assert.match(messages.join('\n'), /#50/)
  assert.match(messages.join('\n'), /pr:more/)
})

// `pnpm work pr` removes pr:more when it prepares the last PR, before that PR merges: a deploy of an
// earlier part must not close the ticket then.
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

test('the open PR is read before any write, and not for a closed ticket or one with pr:more', async () => {
  const { io, calls } = fakeIo({
    50: { state: 'open', labels: [{ name: 'pr:more' }] },
    51: { state: 'open', labels: [] },
  })
  io.run = () => 'docs: x\n\nRefs: #50\nRefs: #51\nRefs: #52\n'
  io.issue = (number) => ({
    html_url: `u${number}`,
    state: number === 52 ? 'closed' : 'open',
    labels: number === 50 ? [{ name: 'pr:more' }] : [],
  })
  assert.deepEqual(await closeUnobserved({ sha: SHA, from: FROM }, io), [])
  assert.deepEqual(of(calls, 'openPr'), [51])
  const index = (command) => calls.findIndex((c) => c.command === command && c.number === 51)
  assert.ok(index('openPr') < index('comment'))
})
