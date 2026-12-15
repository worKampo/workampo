import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closeUnobserved } from './close-unobserved.mjs'

// Ticket 496, E5: the staging job leaves open a ticket whose issue carries the label `pr:more`: the
// merge was one PR of several. The labels come as the issues REST endpoint returns them.

// The node:test equivalent of `it.fails`: green while the body still throws, red once the behaviour
// exists, so the mark is removed then.
const fails = (name, body) =>
  test(name, async () => {
    await assert.rejects(async () => body())
  })

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const FROM = 'ffffffffffffffffffffffffffffffffffffffff'
const BOT = { login: 'github-actions[bot]', type: 'Bot' }

function fakeIo(issues) {
  const calls = []
  const io = {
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

fails(
  'E5: a ticket with pr:more stays open and does not move to Done; one without it closes',
  async () => {
    const { io, calls } = fakeIo({
      50: { state: 'open', labels: [{ name: 'size:L' }, { name: 'pr:more' }] },
      51: { state: 'open', labels: [{ name: 'size:M' }] },
    })
    assert.deepEqual(await closeUnobserved({ sha: SHA, from: FROM }, io), [])
    assert.deepEqual(of(calls, 'close'), [51])
    assert.deepEqual(of(calls, 'moveToDone'), [51])
    assert.ok(!of(calls, 'comment').includes(50))
  },
)

fails('E5: a ticket with pr:more is not a failure of the job', async () => {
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
