import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from './console/console.mjs'
import { runQueue } from './go.mjs'
import { summarize } from './go.summary.mjs'

const RULER = '─'.repeat(40)
const at = ([day, hour, minute]) => new Date(2026, 11, day, hour, minute)
const done = (number, more) => ({
  ...{ number, title: `T${number}`, outcome: 'done', interventions: 0, decisions: [] },
  ...more,
})

function open(time) {
  let shown = ''
  const clock = { time }
  const view = createConsole({ out: { write: (t) => (shown += t) }, now: () => clock.time })
  return { view, clock, shown: () => shown }
}

function told(end) {
  const { view, shown } = open(at([28, 17, 38]))
  const empty = { results: [], skips: [], waiting: [], current: null, isBroken: false }
  summarize(view, { end: { ...empty, ...end }, ms: 78 * 60_000 })
  return shown()
}

test('several tickets end with how many were done, the total time and a line for each', () => {
  const results = [done(712, { decisions: ['◆ blue'], interventions: 1 }), done(710)]
  const list = '✓ #712 T712\n✓ #710 T710\n'
  assert.equal(told({ results }), `Terminados 2/2 (1 h 18 min) ${RULER}\n\n${list}`)
})

test('E3: one ticket that ends well has no summary, and one that stops says why', () => {
  assert.equal(told({ results: [done(712)] }), '')
  assert.equal(told({}), 'No queda nada por hacer.\n')
  const stopped = done(712, { outcome: 'skipped', why: 'Falta una clave' })
  const skips = [{ number: 712, title: 'T712', why: 'Falta una clave' }]
  const list = '✓ #710 T710\n■ #712 T712\n  Falta una clave\n'
  assert.equal(
    told({ results: [done(710), stopped], skips }),
    `Terminados 1/2 (1 h 18 min) ${RULER}\n\n${list}`,
  )
  const left = told({ skips: [{ number: 3, title: 'T3', why: 'lo hace product' }] })
  assert.match(left, /^Terminados 0\/1 .*\n\n■ #3 T3\n {2}Sin hacer: lo hace product\n$/)
})

test('a broken queue also lists the tickets it did not reach', async () => {
  const start = async () => ({ outcome: 'broken', why: 'Staging falla', decisions: [] })
  const gh = { tickets: async () => [ticket(1), ticket(2)] }
  const shown = told(await runQueue({ request: { prd: 11 }, gh, start }))
  const [head, , ...lines] = shown.trimEnd().split('\n')
  assert.match(head, /^Terminados 0\/2 /)
  assert.deepEqual(lines, [
    ...['■ #1 T1', '  Staging falla', '■ #2 T2', '  Sin hacer: la cola se paró antes', ''],
    'La cola se para aquí. Cuando esté resuelto: pnpm go',
  ])
})

test('a broken queue lists the rest of a split ticket, once', async () => {
  const start = async () => ({ outcome: 'broken', why: 'Staging falla', decisions: [], rest: 9 })
  const listed = async (tickets) => {
    const gh = { tickets: async () => tickets }
    return told(await runQueue({ request: { tickets: [1, 2] }, gh, start }))
  }
  const shown = await listed([ticket(1), ticket(2)])
  assert.match(shown, /^Terminados 0\/3 /)
  assert.match(shown, /■ #9 Lo que queda de #1\n {2}Sin hacer: la cola se paró antes\n■ #2 T2/)
  // Started again after a cut, the queue already has it, with its own title.
  const known = await listed([ticket(1), ticket(9), ticket(2)])
  assert.match(known, /^Terminados 0\/3 /)
  assert.match(known, /■ #9 T9\n/)
})

const ticket = (number, more) => ({
  ...{ number, title: `T${number}`, state: 'open', labels: [], body: '', blockedBy: [] },
  ...more,
})

/** The place in the queue that each ticket was told. */
async function places(tickets, { ends = {}, past } = {}) {
  const said = []
  const start = async ({ ticket: { number }, place }) => {
    said.push(`#${number} ${place.at} de ${place.all}`)
    return { outcome: 'done', decisions: [], interventions: 0, ...ends[number] }
  }
  const gh = { tickets: async () => tickets }
  await runQueue({ request: { prd: 11 }, gh, start, past })
  return said
}

test('the place counts what the queue will do, and not what it skips', async () => {
  const tickets = [
    ticket(1, { labels: ['owner:product'] }),
    ticket(2, { blockedBy: [3] }),
    ticket(3),
    ticket(4, { blockedBy: [1] }),
  ]
  // #2 waits for #3, so it will be done; #4 waits for one that is skipped.
  assert.deepEqual(await places(tickets), ['#3 1 de 2', '#2 2 de 2'])
  assert.deepEqual(await places([ticket(3)]), ['#3 1 de 1'])
  // Cut and started again, it goes on counting where it was.
  assert.deepEqual(await places([ticket(3)], { past: [done(2)] }), ['#3 2 de 2'])
})

test('a queue that fails still says what it had done, what it skipped and why it stops', async () => {
  const start = async ({ ticket: { number } }) => {
    if (number === 2) throw new Error('GitHub POST: 422')
    return done(number)
  }
  const product = ticket(3, { labels: ['owner:product'] })
  const gh = { tickets: async () => [ticket(1), ticket(2), product] }
  const end = await runQueue({ request: { prd: 11 }, gh, start })
  assert.match(
    told(end),
    /^Terminados 1\/3 .*\n\n✓ #1 T1\n■ #3 T3\n {2}Sin hacer: lo hace product\n■ #2 T2\n {2}GitHub POST: 422\n\nLa cola se/,
  )
})

test('a queue that fails between two tickets says so apart from them', async () => {
  const lists = [[ticket(1), ticket(2)]]
  const gh = {
    tickets: async () => {
      if (!lists.length) throw new Error('GitHub GET: 422')
      return lists.shift()
    },
  }
  const start = async ({ ticket: { number } }) => done(number)
  const shown = told(await runQueue({ request: { prd: 11 }, gh, start }))
  assert.match(
    shown,
    /✓ #1 T1\n■ #2 T2\n {2}Sin hacer: .*\n\n✗ GitHub GET: 422\nLa cola se para aquí/,
  )
})

test('it begins with the product, the date and the time', () => {
  const { view, shown } = open(at([28, 16, 20]))
  view.header('worKampo · flujo')
  view.log('Ticket #712')
  assert.equal(shown(), 'worKampo · flujo   lunes 28 dic 2026, 16:20\nTicket #712\n')
})

test('a new day is said before the next line that has its time', () => {
  const { view, clock, shown } = open(at([28, 23, 50]))
  view.header('x')
  view.entry('23:50 ✓ one')
  clock.time = at([29, 0, 5])
  view.log('no time')
  view.gap()
  view.entry('00:05 ✓ two')
  view.entry('00:06 ✓ three')
  const [, ...lines] = shown().split('\n')
  assert.deepEqual(lines, [
    ...['23:50 ✓ one', 'no time', '', 'martes 29 dic 2026', '00:05 ✓ two', '00:06 ✓ three', ''],
  ])
  clock.time = at([30, 9, 0])
  view.place({ at: 2, all: 2 })
  assert.ok(shown().endsWith(`\n\n\nmiércoles 30 dic 2026\nTicket 2/2 ${'─'.repeat(40)}\n`))
})
