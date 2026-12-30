import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from './console/console.mjs'
import { openClock } from './go.clock.mjs'
import { openDiary, parseComment } from './go.diary.mjs'
import { world } from './ticket/ticket.test-support.mjs'

const MINUTE = 60_000

/** The ticket's folder, its comment and a clock that the test moves. */
function desk() {
  const store = new Map()
  const at = { time: new Date(2026, 11, 29, 23, 44).getTime() }
  const files = {
    read: (name) => store.get(name) ?? '',
    write: (name, text) => store.set(name, text),
    remove: (name) => store.delete(name),
  }
  const pass = (minutes) => {
    at.time += minutes * MINUTE
  }
  return { at, store, files, pass, now: () => new Date(at.time) }
}

test('E5: a night stopped does not count, whether it was stopped or closed at once', () => {
  for (const isClosedAtOnce of [false, true]) {
    const { at, files, pass, now } = desk()
    const state = { since: now() }
    const first = openClock({ state, files, now })
    pass(isClosedAtOnce ? 5 : 15)
    first.save()
    if (isClosedAtOnce) {
      // The comment stays with 5 minutes: the other 10 are only in the folder.
      pass(10)
      first.beat()
    }
    at.time = new Date(2026, 11, 30, 8, 16).getTime()
    const second = openClock({ state: JSON.parse(JSON.stringify(state)), files, now })
    pass(72)
    assert.equal(second.worked(), 87 * MINUTE)
  }
})

test('a ticket halfway from before counts until its comment was last written', () => {
  const { files, now } = desk()
  const state = { since: '2026-12-29T10:00:00Z' }
  const open = (savedAt) => openClock({ state, files, now, savedAt }).worked()
  assert.equal(open('2026-12-29T10:20:00Z'), 20 * MINUTE)
  assert.equal(open(undefined), 0)
})

test('a file that is broken, or cannot be read or written, stops nothing', () => {
  const { files, store, now } = desk()
  store.set('worked', '\0\0')
  let tries = 0
  const fail = () => {
    tries++
    throw new Error('EBUSY')
  }
  const open = (broken) => openClock({ state: { worked: 5 }, files: { ...files, ...broken }, now })
  const clock = open({ write: fail })
  clock.beat()
  assert.equal(tries, 1)
  assert.equal(clock.worked(), 5)
  assert.equal(open({ read: fail }).worked(), 5)
  assert.equal(tries, 2)
})

test('what is worked is kept also while the ticket begins, which GitHub can make long', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  let isKept = false
  const saveComment = async () => {
    t.mock.timers.tick(15_000)
    isKept = w.store.has('worked')
    throw new Error('GitHub is down')
  }
  const kept = JSON.stringify({ status: 'construyendo', branch: 'b', worked: 5 })
  const w = world({ own: `<!-- pnpm-go ${kept} -->\n### Diario\n`, github: { saveComment } })
  w.store.set('diary.md', '✓ Unsent\n')
  await assert.rejects(w.run(), /GitHub is down/)
  assert.ok(isKept)
})

test('that time goes by does not write in GitHub, and the next change takes it', async () => {
  const { files, pass, now } = desk()
  const bodies = []
  const diary = await openDiary({
    ...{ ticket: { number: 1 }, branch: 'b', files, now },
    view: createConsole({ out: { write() {} }, now }),
    folder: { committedSteps: () => [] },
    gh: { saveComment: async ({ body }) => bodies.push(body) },
  })
  await diary.begin()
  await diary.sync()
  pass(7)
  await diary.sync()
  assert.equal(bodies.length, 1)
  diary.add('✓', 'It is done')
  await diary.sync()
  assert.equal(bodies.length, 2)
  assert.equal(parseComment(bodies[1]).state.worked, 7 * MINUTE)
})

test('E5: the total in the console and in the ticket goes on from what was worked', async () => {
  const state = { status: 'en staging', branch: 'b', interventions: 0, pr: 50, merged: 'merged' }
  const kept = JSON.stringify({ ...state, since: '2026-12-25T22:00:00Z', worked: 87 * MINUTE })
  const own = `<!-- pnpm-go ${kept} -->\n### Plan\n\n- [x] 1. Done\n\n### Diario\n\n23:44 ▶ Empieza`
  const w = world({ own })
  await w.run()
  for (const text of [w.shown(), w.comment()])
    assert.match(text, /Funciona en staging\. Total: 1 h 27 min · /)
})
