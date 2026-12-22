// Ticket 403: `pnpm work order` prints the path of the MVP, read only, from the order of `next` (ADR-0094).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { page } from '../board/_shared/board-test-support.mjs'
import { next } from '../next/next.mjs'
import { orderResponses, prd } from '../start/start.test-support.mjs'
import { technicalPrd } from '../start/start.two-folders.test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { order } from './order.mjs'

const R = CONFIG.github.repository
const BASE = { numbers: [], json: false, dryRun: false }
const t = (number, extra = {}) => ({
  number,
  state: 'open',
  title: `Ticket ${number}`,
  size: 's',
  pending: false,
  blocked: 0,
  ...extra,
})
const named = (title, p) => ({ ...p, title })
const PRDS = [
  named('[PRD] Estructura', prd(10)),
  named('[PRD] Harness', prd(11)),
  named('[PRD] Landing', prd(12)),
  named('[PRD] Facturas', prd(13)),
  named('[PRD] Roles', prd(30, 'Post-MVP')),
  named('[PRD] Mantenimiento', prd(384)),
  named('[PRD] Diferido técnico', prd(390, 'Post-MVP')),
]
const CHAIN = { blockedBy: { 11: [10], 12: [11], 13: [12], 111: [400] } }
const SUBS = {
  10: [
    t(100, { state: 'closed' }),
    t(101, { title: 'Server package' }),
    t(102),
    t(103, { size: null }),
  ],
  11: [t(111, { blocked: 1 }), t(112, { pending: true, size: null })],
  12: [],
  13: [t(131)],
  30: [t(300, { state: 'closed' }), t(301)],
  384: [t(500), t(501)],
  390: [],
}
const board = (...cards) => ({ 'gh api graphql': page(cards) })
const BOARD = board([100, 'Done'], [101, 'Ready'], [102, 'Ready'], [111, 'Backlog'], [131, 'Ready'])

function runOrder({ args = {}, subIssues = SUBS, responses = {} } = {}) {
  const io = fakeIo({
    ...orderResponses({ openPrds: PRDS, subIssues, ...CHAIN }),
    ...BOARD,
    [`gh api --paginate repos/${R}/issues/11/comments`]: '77\n',
    [`gh api --paginate repos/${R}/issues/10/comments`]: '',
    ...responses,
  })
  const run = () => order(io, { args: { ...BASE, ...args }, config: CONFIG })
  return { io, run }
}
const printed = async (options) => {
  const { io, run } = runOrder(options)
  await run()
  return io
}

test('it prints the PRD in progress and the next one with their tickets, then the chain of the rest, and never writes', async () => {
  const io = await printed()
  const lines = io.output.join('\n').split('\n')
  assert.deepEqual(lines, [
    'Carril de producto',
    'MVP · PRD #10 Estructura (1/4)',
    '  ✓ #100',
    '    #101  Server package  S  Ready',
    '    #102  Ticket 102      S  Ready',
    '    #103  Ticket 103      —  falta refinar',
    'PRD #11 Harness (0/2) · excepción: va antes',
    '    #111  Ticket 111  S  Backlog  ⧗ bloqueado por #400',
    '    #112  Ticket 112  —  falta refinar',
    'Siguientes PRD: #12 → #13  (sin refinar: #12)',
    'Sin orden: PRD #384 Mantenimiento: #500, #501 · PRD #390 Diferido técnico: ningún ticket abierto',
  ])
  assert.deepEqual(writeCalls(io), [])
})

test('a ticket in Define, Build or Review is marked ▶ with its phase', async () => {
  const io = await printed({
    responses: board([100, 'Done'], [101, 'Build'], [102, 'Review'], [111, 'Ready']),
  })
  const out = io.output.join('\n')
  assert.match(out, /^ {2}▶ #101 {2}Server package {2}S {2}Build$/m)
  assert.match(out, /^ {2}▶ #102 .* {2}Review$/m)
  assert.match(out, /^ {4}#111 .* {2}Ready/m)
})

test('--all prints every MVP PRD whole and no "Siguientes" line', async () => {
  const io = await printed({ args: { all: true } })
  const out = io.output.join('\n')
  assert.match(out, /^PRD #12 Landing \(0\/0\)$/m)
  assert.match(out, /^PRD #13 Facturas \(0\/1\)$/m)
  assert.match(out, /^ {4}#131 .* {2}Ready$/m)
  assert.doesNotMatch(out, /Siguientes PRD/)
  assert.doesNotMatch(out, /Roles/)
})

test('--post-mvp prints the Post-MVP chain, one line per PRD, with the PRDs without order last', async () => {
  const io = await printed({ args: { postMvp: true } })
  assert.deepEqual(io.output.join('\n').split('\n'), [
    'Post-MVP:',
    '  PRD #30 Roles (1/2)',
    'Sin orden: PRD #384 Mantenimiento: #500, #501 · PRD #390 Diferido técnico: ningún ticket abierto',
  ])
})

test('--json gives the same view as data, and the first ticket Ready that is neither done nor started is the one next prints', async () => {
  const { io, run } = runOrder({ args: { json: true } })
  await run()
  const view = JSON.parse(io.output.at(-1)).lanes.find((l) => l.lane === 'product')
  assert.deepEqual(
    view.shown.map((p) => p.number),
    [10, 11],
  )
  assert.deepEqual(view.rest, [12, 13])
  const ticket = view.shown
    .flatMap((p) => p.tickets)
    .find((x) => !x.closed && !x.started && x.column === 'Ready')
  const nextIo = fakeIo({
    ...orderResponses({ openPrds: PRDS, subIssues: SUBS, ...CHAIN }),
    'gh api graphql': {
      data: {
        repository: {
          issue: {
            title: ticket.title,
            projectItems: {
              nodes: [{ project: { number: 1 }, fieldValueByName: { name: 'Ready' } }],
            },
          },
        },
      },
    },
  })
  await next(nextIo, {
    args: { numbers: [], json: true, dryRun: false },
    config: CONFIG,
  })
  const picked = JSON.parse(nextIo.output.at(-1)).lanes.find((l) => l.lane === 'product')
  assert.equal(picked.number, ticket.number)
  assert.equal(picked.prd, view.shown[0].number)
})

test('no open PRD says so; a board that cannot be read warns and shows no phase', async () => {
  const none = await printed({
    subIssues: { ...SUBS },
    responses: { [`gh api --paginate repos/${R}/issues?`]: '' },
  })
  assert.match(none.output.join('\n'), /No hay PRD abiertos\./)
  const io = await printed({ responses: { 'gh api graphql': new Error('HTTP 502') } })
  assert.match(io.warnings.join('\n'), /the board cannot be read: .*HTTP 502/)
  assert.match(io.output.join('\n'), /^ {4}#101 .* {2}\?$/m)
})

test('a failed read throws and prints nothing', () => {
  const { io, run } = runOrder({
    responses: { [`gh api --paginate repos/${R}/issues?`]: new Error('HTTP 500') },
  })
  assert.throws(run, /HTTP 500/)
  assert.deepEqual(io.output, [])
})

test('a card with no Status shows Backlog, like a ticket with no card', async () => {
  const io = await printed({ responses: board([100, 'Done'], [101, ''], [102, 'Ready']) })
  assert.match(io.output.join('\n'), /^ {4}#101 .* {2}Backlog$/m)
})

test('the exception comment counts only when the person or the App wrote it', async () => {
  const { io, run } = runOrder()
  await run()
  const call = io.calls.find((c) => c.join(' ').includes('issues/11/comments'))
  const jq = call.at(-1)
  assert.match(jq, /\.user\.login == "workampo-agents\[bot\]" and \.user\.type == "Bot"/)
  assert.match(
    jq,
    new RegExp(`\\.user\\.login == "${CONFIG.github.account}" and \\.user\\.type == "User"`),
  )
})

test('with no open MVP PRD the path is the Post-MVP chain, as in next', async () => {
  const io = await printed({
    responses: {
      [`gh api --paginate repos/${R}/issues?`]: [named('[PRD] Roles', prd(30, 'Post-MVP'))]
        .map((p) => JSON.stringify(p))
        .join('\n'),
    },
  })
  assert.match(io.output.join('\n'), /^Post-MVP · PRD #30 Roles \(1\/2\)$/m)
  assert.match(io.output.join('\n'), /^ {4}#301 /m)
})

test('a PRD blocked by something outside the path is marked in its header, since next skips it', async () => {
  const io = await printed({
    responses: {
      [`gh api --paginate repos/${R}/issues?`]: [
        named('[PRD] A', prd(10)),
        named('[PRD] B', prd(11)),
      ]
        .map((p) => JSON.stringify(p))
        .join('\n'),
      [`gh api --paginate repos/${R}/issues/10/dependencies/blocked_by`]: '99\n',
    },
  })
  assert.match(io.output.join('\n'), /^MVP · PRD #10 A \(1\/4\) · ⧗ bloqueado por #99$/m)
})

test('--all --post-mvp with no open MVP PRD prints the Post-MVP chain once', async () => {
  const io = await printed({
    args: { all: true, postMvp: true },
    responses: {
      [`gh api --paginate repos/${R}/issues?`]: JSON.stringify(
        named('[PRD] Roles', prd(30, 'Post-MVP')),
      ),
    },
  })
  const out = io.output.join('\n')
  assert.match(out, /^Post-MVP · PRD #30 Roles/m)
  assert.doesNotMatch(out, /^Post-MVP:$/m)
})

// Ticket 450 decision 9: the MVP path per lane. PRD #10 and #11 are technical (#11 after #10), #12, #13
// and #14 product, in a chain; #12 is also blocked by the technical #11, which its lane ignores.
const LANE_PRDS = [
  named('[PRD] Estructura', technicalPrd(10)),
  named('[PRD] Harness', technicalPrd(11)),
  named('[PRD] Landing', prd(12)),
  named('[PRD] Facturas', prd(13)),
  named('[PRD] Reportes', prd(14)),
  named('[PRD] Mantenimiento', technicalPrd(384)),
  named('[PRD] Diferido técnico', prd(390, 'Post-MVP')),
]
const LANE_CHAIN = { blockedBy: { 11: [10], 12: [11], 13: [12], 14: [13] } }
const LANE_SUBS = {
  10: [t(101, { title: 'Server package' })],
  11: [t(111)],
  12: [t(121)],
  13: [t(131)],
  14: [t(141)],
  384: [t(500)],
  390: [],
}
const LANE_BOARD = board(
  [101, 'Ready'],
  [111, 'Ready'],
  [121, 'Ready'],
  [131, 'Ready'],
  [141, 'Ready'],
)
const lanesOf = async (chain = {}) => {
  const io = fakeIo({
    ...orderResponses({
      openPrds: LANE_PRDS,
      subIssues: LANE_SUBS,
      ...LANE_CHAIN,
      blockedBy: { ...LANE_CHAIN.blockedBy, ...chain },
    }),
    ...LANE_BOARD,
    [`gh api --paginate repos/${R}/issues/10/comments`]: '',
    [`gh api --paginate repos/${R}/issues/11/comments`]: '',
    [`gh api --paginate repos/${R}/issues/12/comments`]: '',
    [`gh api --paginate repos/${R}/issues/13/comments`]: '',
  })
  await order(io, { args: BASE, config: CONFIG })
  return { io, lines: io.output.join('\n').split('\n') }
}
const at = (lines, pattern) => lines.findIndex((line) => pattern.test(line))

test('order prints a header per lane, technical first, with that lane PRDs under it', async () => {
  const { lines } = await lanesOf()
  const technical = at(lines, /^Carril técnico/)
  const product = at(lines, /^Carril de producto/)
  assert.ok(technical >= 0 && product > technical, lines.join('\n'))
  const inTechnical = lines.slice(technical, product).join('\n')
  const inProduct = lines.slice(product).join('\n')
  assert.match(inTechnical, /^PRD #10 Estructura|^MVP · PRD #10 Estructura/m)
  assert.match(inTechnical, /^PRD #11 Harness/m)
  assert.match(inTechnical, /#101 {2}Server package/)
  assert.doesNotMatch(inTechnical, /PRD #12|PRD #13/)
  assert.match(inProduct, /^(MVP · )?PRD #12 Landing/m)
  assert.match(inProduct, /^PRD #13 Facturas/m)
  assert.doesNotMatch(inProduct, /PRD #10|PRD #11/)
})

test('order: the chain of a lane ignores the blockers from the other lane', async () => {
  const { lines } = await lanesOf()
  assert.ok(at(lines, /^Carril de producto/) >= 0, lines.join('\n'))
  // #12 is blocked by the technical #11 and still opens the product lane, with no "bloqueado".
  assert.doesNotMatch(lines.join('\n'), /PRD #12[^\n]*bloqueado/)
  const crossed = await lanesOf({ 10: [13] })
  assert.doesNotMatch(crossed.lines.join('\n'), /PRD #10[^\n]*bloqueado/)
})

test('order: a blocker that is no PRD of the lane still marks the head PRD, as before', async () => {
  const { lines } = await lanesOf({ 10: [99] })
  assert.ok(at(lines, /^Carril técnico/) >= 0, lines.join('\n'))
  assert.match(lines.join('\n'), /^(MVP · )?PRD #10 Estructura \(0\/1\) · ⧗ bloqueado por #99$/m)
})

test('order: the "Siguientes PRD" chain is per lane', async () => {
  const { lines } = await lanesOf()
  const technical = at(lines, /^Carril técnico/)
  const product = at(lines, /^Carril de producto/)
  const next = at(lines, /^Siguientes PRD: #14/)
  assert.ok(next > product, lines.join('\n'))
  assert.ok(!lines.slice(technical, product).some((line) => /^Siguientes PRD/.test(line)))
})

test('order: the PRDs without order stay in one line at the end, as today', async () => {
  const { lines } = await lanesOf()
  assert.ok(at(lines, /^Carril técnico/) >= 0, lines.join('\n'))
  const without = lines.filter((line) => /^Sin orden:/.test(line))
  assert.equal(without.length, 1)
  assert.equal(lines.at(-1), without[0])
  assert.match(without[0], /PRD #384 Mantenimiento: #500/)
})

test('order still never writes', async () => {
  const { io, lines } = await lanesOf()
  assert.ok(at(lines, /^Carril técnico/) >= 0)
  assert.deepEqual(writeCalls(io), [])
})

test('order: the milestone rule is global, a lane with only Post-MVP PRDs shows none while an MVP PRD is open', async () => {
  const io = fakeIo({
    ...orderResponses({
      openPrds: [
        named('[PRD] Estructura', technicalPrd(10, 'Post-MVP')),
        named('[PRD] Landing', prd(12)),
      ],
      subIssues: { 10: [t(101)], 12: [t(121)] },
    }),
    ...board([101, 'Ready'], [121, 'Ready']),
    [`gh api --paginate repos/${R}/issues/12/comments`]: '',
  })
  await order(io, { args: BASE, config: CONFIG })
  const out = io.output.join('\n')
  assert.match(out, /^Carril de producto$/m)
  assert.doesNotMatch(out, /Carril técnico|PRD #10/)
})
