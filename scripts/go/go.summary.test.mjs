import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from './go.console.mjs'
import { runQueue } from './go.mjs'
import { summarize } from './go.summary.mjs'

const RULER = '────────────'
const at = ([day, hour, minute]) => new Date(2026, 11, day, hour, minute)
const done = (number, more) => ({
  ...{ number, outcome: 'done', interventions: 0, decisions: [] },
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
  summarize(view, { end: { results: [], skips: [], isBroken: false, ...end }, ms: 78 * 60_000 })
  return shown()
}

test('several tickets end with their summary and the total time', () => {
  const results = [done(712, { decisions: ['◆ blue'], interventions: 1 }), done(710)]
  assert.equal(
    told({ results }),
    `${RULER} Resumen · 17:38
Tiempo total: 1 h 18 min
✓ #712 · 1 intervención
◆ blue
✓ #710 · 0 intervenciones
`,
  )
})

test('E6: one ticket that ends well has no summary, and one that stops says why', () => {
  assert.equal(told({ results: [done(712)] }), '')
  const stopped = done(712, { outcome: 'skipped', why: 'Falta una clave', interventions: 1 })
  const skips = [{ number: 712, why: 'Falta una clave' }]
  const skipped = told({ results: [stopped], skips })
  assert.match(skipped, /Resumen · 17:38\n.*\n■ #712 · 1 intervención\n {2}Falta una clave\n$/)
  const left = told({ skips: [{ number: 3, why: 'lo hace product' }] })
  assert.match(left, /\n {2}#3 sin hacer: lo hace product\n$/)
  const broken = told({ results: [{ ...stopped, outcome: 'broken' }], isBroken: true })
  assert.match(broken, /Falta una clave\n\nLa cola se para aquí/)
})

const ticket = (number, more) => ({
  ...{ number, state: 'open', labels: [], body: '', blockedBy: [] },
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
  const shown = told(end)
  assert.match(
    shown,
    /✓ #1 .*\n {2}#3 sin hacer: lo hace product\n✗ GitHub POST: 422\n\nLa cola se/,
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
