import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from './console/console.mjs'
import { ticketOf } from './go.github.mjs'
import { pastResults, runQueue, tidy } from './go.mjs'
import {
  insertAfter,
  nextTicket,
  parseArgs,
  readQueue,
  showStart,
  writeQueue,
} from './go.queue.mjs'

const ticket = (number, more) => ({
  ...{ number, title: `T${number}`, state: 'open', labels: [], body: '', blockedBy: [] },
  ...more,
})
const done = { outcome: 'done', decisions: [], interventions: 0 }

test('an order is a ticket, a list or a PRD, and the queue file gives back the same', () => {
  assert.deepEqual(parseArgs([]), { request: null, isNew: false })
  assert.deepEqual(parseArgs(['--new', '326']), { request: { tickets: [326] }, isNew: true })
  for (const request of [{ prd: 11 }, { tickets: [412, 685] }])
    assert.deepEqual(readQueue(writeQueue(request)), request)
  assert.throws(() => parseArgs(['prd']), /Uso/)
  assert.throws(() => parseArgs(['all']), /no es un número/)
  assert.equal(readQueue(''), null)
})

/** What the console says as a run of these tickets begins, those in `closed` being done. */
async function begun({ request, closed = [], titles = {}, out }) {
  let shown = ''
  const view = createConsole({ out: { write: (text) => (shown += text), ...out } })
  view.log('worKampo')
  const all = (request.tickets ?? [1, 2]).map((number) => {
    const state = closed.includes(number) ? 'closed' : 'open'
    return ticket(number, { state, title: titles[number] ?? `T${number}` })
  })
  const gh = {
    tickets: async () => all,
    talk: async () => ({ own: { body: commentOf({ status: 'hecho' }) } }),
  }
  showStart(view, { request, ...(await pastResults({ request, gh })) })
  return shown.replace('worKampo\n', '')
}

test('E1: a list begins with all its tickets, and those done are marked when it goes on', async () => {
  const request = { tickets: [1, 2, 3, 4] }
  const list = '\nTickets\n[ ] #1 T1\n[ ] #2 T2\n[ ] #3 T3\n[ ] #4 T4\n'
  assert.equal(await begun({ request }), list)
  const again = list.replace('[ ] #1', '[✓] #1').replace('[ ] #2', '[✓] #2')
  assert.equal(await begun({ request, closed: [1, 2] }), again)
})

test('E2: one ticket has no list, and a PRD begins with its name', async () => {
  assert.equal(await begun({ request: { tickets: [1] } }), 'Ticket #1\n')
  assert.equal(await begun({ request: { prd: 11 }, closed: [1] }), 'PRD #11\n✓ #1 hecho\n')
})

test('a title longer than the console goes on below, with its words whole', async () => {
  const titles = { 1: 'Ayuda: el buscador, en la portada' }
  const shown = await begun({
    ...{ request: { tickets: [1, 2] }, titles },
    out: { isTTY: true, columns: 26 },
  })
  assert.ok(shown.includes('\n[ ] #1 Ayuda: el\n    buscador, en la\n    portada\n'), shown)
})

test('a title cannot give orders to the console', () => {
  const issue = { number: 1, title: 'One\x1b[2J\x9b2J two', state: 'open', labels: [] }
  assert.equal(ticketOf(issue, []).title, 'One [2J 2J two')
})

test('the next ticket is the first that can be done, and the others say why not', () => {
  const { next, skips } = nextTicket([
    ticket(1, { state: 'closed' }),
    ticket(2, { labels: ['owner:product'] }),
    ticket(3, { body: 'Pendiente de refinar: el diseño.' }),
    ticket(4, { blockedBy: [9] }),
    ticket(5, { body: 'Pendiente de refinar: nada.' }),
  ])
  assert.equal(next.number, 5)
  assert.equal(skips.map((s) => s.number).join(), '2,3,4')
})

test('a ticket being refined is skipped by its text, not by its label', () => {
  for (const label of ['refine:agree', 'refine:contrast', 'refine:clarify']) {
    const labels = [label]
    const { next, skips } = nextTicket([
      ticket(1, { labels, body: 'Pendiente de refinar: el diseño.' }),
      ticket(2, { labels }),
    ])
    assert.deepEqual(
      skips.map((s) => s.number),
      [1],
      label,
    )
    assert.equal(next?.number, 2, label)
  }
})

test('the rest of a split ticket goes right behind it', () => {
  const after = (request) => insertAfter(request, { ticket: 1, rest: 9 })
  assert.deepEqual(after({ tickets: [1, 2] }), { tickets: [1, 9, 2] })
  assert.deepEqual(after({ prd: 11 }), { prd: 11 })
})

// Runs a queue where GitHub is late to say that a ticket closed, with a fixed end for some.
async function play({ tickets, ends = {} }) {
  const started = []
  const start = async ({ ticket: { number }, decisions }) => {
    started.push([number, ...decisions].join(' '))
    return { ...done, ...ends[number] }
  }
  const gh = { tickets: async () => tickets }
  return { ...(await runQueue({ request: { prd: 11 }, gh, start })), started: started.join() }
}

test('a ticket done frees the one that waited for it, and passes on its decisions', async () => {
  const tickets = [ticket(2, { blockedBy: [1] }), ticket(1)]
  const { started } = await play({ tickets, ends: { 1: { decisions: ['◆ blue'] } } })
  assert.equal(started, '1,2 ◆ blue')
})

const commentOf = (state) =>
  `<!-- pnpm-go ${JSON.stringify({ interventions: 1, ...state })} -->\n### Plan\n\nx\n### Diario\n\n10:00 ◆ blue`

test('a ticket the deploy closed before pnpm go could end it is ended, and only if it is merged', async () => {
  const states = {
    1: { status: 'en staging', merged: 'a' },
    2: { status: 'en CI', pr: 50 },
    3: { status: 'en CI', pr: 51 },
    4: { status: 'parado' },
  }
  const tickets = [1, 2, 3, 4].map((number) => ticket(number, { state: 'closed' }))
  const gh = {
    tickets: async () => tickets,
    talk: async (number) => ({ own: { body: commentOf(states[number]) } }),
    pr: async (number) => ({ merged: number === 50 }),
  }
  const { past, unended, left } = await pastResults({ request: { prd: 11 }, gh })
  assert.deepEqual(
    [unended, left],
    [
      [1, 2],
      [1, 2],
    ],
  )
  assert.deepEqual(
    past.map((p) => p.number),
    [3, 4],
  )
  const started = []
  const start = async ({ ticket: { number, state } }) => started.push([number, state]) && done
  await runQueue({ request: { prd: 11 }, gh, start, past, unended })
  assert.deepEqual(started, [
    [1, 'closed'],
    [2, 'closed'],
  ])
})

test('only the folder of a ticket with nothing left is deleted, whatever queue it was of', async () => {
  const states = {
    1: { status: 'en staging', merged: 'a' },
    2: { status: 'en CI', pr: 50 },
    3: { status: 'hecho', merged: 'b' },
    4: { status: 'parado' },
    6: { status: 'en staging', merged: 'c' },
  }
  const cleaned = []
  const told = []
  await tidy({
    gh: {
      isClosed: async (number) => number !== '5',
      talk: async (number) => ({ own: states[number] && { body: commentOf(states[number]) } }),
      pr: async () => ({ merged: true }),
    },
    folder: {
      leftovers: () => ['1', '2', '3', '4', '5', '6', '7'],
      clean: (number) => cleaned.push(number),
    },
    view: { entry: (text) => told.push(text) },
    unended: [6],
  })
  assert.deepEqual(cleaned, ['3', '4', '7'])
  assert.equal(told.length, 2)
  assert.match(told[0], /#1 .*pnpm go 1$/)
})

test('a queue that was cut remembers what its done tickets decided', async () => {
  const body = commentOf({ status: 'hecho' })
  const gh = {
    tickets: async () => [
      ticket(1, { state: 'closed' }),
      ticket(2, { state: 'closed' }),
      ticket(3),
    ],
    talk: async (number) => ({ own: number === 1 && { body } }),
  }
  const { past, left } = await pastResults({ request: { prd: 11 }, gh })
  assert.deepEqual(left, [3])
  const first = { number: 1, title: 'T1', interventions: 1, decisions: ['◆ blue'] }
  assert.deepEqual(past, [{ ...done, ...first }])
})

test('a ticket that cannot be done is skipped, with those that depend on it', async () => {
  const tickets = [ticket(1), ticket(2, { blockedBy: [1] }), ticket(3)]
  const ends = { 1: { outcome: 'skipped', why: 'a key' } }
  const { started, skips } = await play({ tickets, ends })
  assert.equal(started, '1,3')
  assert.deepEqual(skips[0], { number: 1, title: 'T1', why: 'a key' })
})

test('a broken staging stops the queue', async () => {
  const tickets = [ticket(1), ticket(2)]
  const { started, isBroken } = await play({ tickets, ends: { 1: { outcome: 'broken' } } })
  assert.deepEqual([started, isBroken], ['1', true])
})
