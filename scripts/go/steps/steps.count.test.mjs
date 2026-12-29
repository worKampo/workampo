import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from '../console/console.mjs'
import { openDiary, parseComment } from '../go.diary.mjs'
import { world } from '../ticket/ticket.test-support.mjs'
import { agentPlan, countSteps, fullPlan } from './steps.count.mjs'

const TWO = 'It is simple.\n\n- [ ] One\n- [ ] Two\n'
const OWN = [
  '3. Revisión interna',
  '4. PR: tests y comentarios, hasta fusionarla',
  '5. Comprobar que funciona en staging',
]

/** The diary of a ticket whose commits say `committed`, over a console, with its own clock. */
async function follow({ own, committed = [], isTTY = false, unsent } = {}) {
  let time = new Date(2026, 11, 28, 16, 24).getTime()
  let shown = ''
  let saved = own
  const store = new Map(own ? [] : [['plan.md', TWO]])
  if (unsent) store.set('diary.md', unsent)
  const files = {
    read: (name) => store.get(name) ?? '',
    write: (name, text) => store.set(name, text),
    remove: (name) => store.delete(name),
  }
  const now = () => new Date(time)
  const out = { isTTY, write: (text) => (shown += text) }
  const view = createConsole({ out, now })
  const diary = await openDiary({
    ...{ ticket: { number: 1 }, branch: 'b', files, now, view },
    folder: { committedSteps: () => committed },
    gh: {
      saveComment: async ({ body }) => {
        saved = body
      },
    },
    own: own && { id: 1, body: own },
  })
  await diary.begin()
  await diary.sync()
  return {
    ...{ diary, view, store, committed },
    comment: () => saved,
    pass: (minutes) => {
      time += minutes * 60_000
    },
    read: () => {
      const read = shown
      shown = ''
      return read
    },
  }
}

test('E1: a step closes with its line, and the next begins after a blank one', async () => {
  const { diary, store, committed, pass, read } = await follow()
  assert.equal(
    read(),
    `16:24 ▶ Empieza

Plan
It is simple.

Construcción
[ ] 1. One
[ ] 2. Two
Entrega
[ ] ${OWN.join('\n[ ] ')}

16:24 ▶ Paso 1/5: One
`,
  )
  pass(7)
  store.set('diary.md', '✓ It is done')
  // Written but with no commit: it is not closed yet.
  await diary.sync()
  assert.equal(read(), '16:31 ✓ It is done\n')
  committed.push(1)
  await diary.sync()
  assert.equal(read(), '16:31 ✓ Paso 1 terminado (7 min)\n\n16:31 ▶ Paso 2/5: Two\n')
  // The last one of the agent also says that the code is finished, only once.
  pass(25)
  committed.push(2)
  await diary.sync()
  await diary.sync()
  assert.equal(
    read(),
    `16:56 ✓ Paso 2 terminado (25 min)

16:56 ✓ Código terminado (32 min) · empieza la entrega
`,
  )
  diary.state.isBuilt = true
  await diary.sync()
  assert.equal(read(), '\n16:56 ▷ Paso 3/5: Revisión interna\n')
})

test('a step opened again once the code was finished is being built again', async () => {
  const { diary, view, committed, read } = await follow()
  view.phase('Construyendo')
  committed.push(1, 2)
  await diary.sync()
  assert.match(read(), /Construyendo → Preparando la entrega\n$/)
  committed.pop()
  await diary.sync()
  await diary.sync()
  assert.equal(read().match(/Preparando la entrega → Construyendo\n/g).length, 1)
  committed.push(2)
  await diary.sync()
  assert.match(read(), /Código terminado .*\n\nConstruyendo → Preparando la entrega\n$/)
})

test('steps done together close in one line, and one done before its turn says no time', async () => {
  const together = await follow()
  together.read()
  together.pass(3)
  together.committed.push(1, 2)
  await together.diary.sync()
  // The review only begins when the agent has finished.
  const code = '16:27 ✓ Código terminado (3 min) · empieza la entrega'
  assert.equal(together.read(), `16:27 ✓ Pasos 1 y 2 terminados (3 min)\n\n${code}\n`)
  together.diary.state.isBuilt = true
  await together.diary.sync()
  assert.equal(together.read(), '\n16:27 ▷ Paso 3/5: Revisión interna\n')
  const early = await follow()
  early.read()
  early.committed.push(2)
  await early.diary.sync()
  assert.equal(early.read(), '16:24 ✓ Paso 2 terminado\n')
})

test('E3: resumed, what is done is marked in the plan and the total is the same', async () => {
  const first = await follow()
  first.committed.push(1)
  await first.diary.sync()
  const again = await follow({ own: first.comment(), committed: [1] })
  const shown = again.read()
  assert.match(shown, /\[✓\] 1\. One\n\[ \] 2\. Two\nEntrega\n\[ \] 3\. Revisión interna\n/)
  assert.ok(shown.endsWith('\n\n16:24 ▶ Paso 2/5: Two\n'), shown)
  assert.doesNotMatch(shown, /✓ Paso/)
  assert.match(again.comment(), /▶ Se retoma: 1 de 5 pasos/)
  assert.equal(again.comment().match(/▶ Paso 2\/5/g).length, 1)
})

test('a ticket cut with the words from before does not say its step again in GitHub', async () => {
  const first = await follow()
  first.committed.push(1)
  await first.diary.sync()
  const own = first.comment().replace(/Paso (\d)\/5/g, 'Paso $1 de 5')
  const again = await follow({ own, committed: [1] })
  assert.ok(again.read().endsWith('\n\n16:24 ▶ Paso 2/5: Two\n'))
  assert.deepEqual(again.comment().match(/▶ Paso 2.*/g), ['▶ Paso 2 de 5: Two  '])
})

test('resumed with a diary, its line goes first and then the plan and what was left unsent', async () => {
  const first = await follow()
  first.store.set('diary.md', '✓ It is done\n')
  first.committed.push(1)
  await first.diary.sync()
  const unsent = '✓ It is done\n✓ Never sent\n'
  const again = await follow({ own: first.comment(), committed: [1], unsent })
  assert.equal(
    again.read(),
    `16:24 ▶ Se retoma: 1 de 5 pasos

Plan
It is simple.

Construcción
[✓] 1. One
[ ] 2. Two
Entrega
[ ] ${OWN.join('\n[ ] ')}

16:24 ✓ Never sent

16:24 ▶ Paso 2/5: Two
`,
  )
})

test('the comment has the whole count, and plan.md only the steps of the agent', async () => {
  const { comment, store } = await follow()
  const group = (name, steps) => `- **${name}**\n  - [ ] ${steps.join('\n  - [ ] ')}\n`
  const groups = group('Construcción', ['1. One', '2. Two']) + group('Entrega', OWN)
  assert.ok(comment().includes(`It is simple.\n\n${groups}\n### Diario`), comment())
  assert.equal(store.get('plan.md'), TWO)
  const { plan } = parseComment(comment())
  assert.equal(plan, 'It is simple.\n\n- [ ] 1. One\n- [ ] 2. Two')
  const notes = '- [x] 1. One\n\n  A note\n- [ ] 2. Two'
  assert.equal(agentPlan(fullPlan(notes, {})), notes)
})

test('E5: a comment with a form from before gives only the steps of the agent, with their marks', async () => {
  const titles = `It is simple.\n\n**Construcción**\n- [x] 1. One\n- [ ] 2. Two\n\n**Entrega**\n- [ ] ${OWN.join('\n- [ ] ')}`
  assert.equal(agentPlan(titles), 'It is simple.\n\n- [x] 1. One\n- [ ] 2. Two')
  const first = await follow()
  first.committed.push(1)
  await first.diary.sync()
  const own = first.comment().replace(/(?<=### Plan\n\n)[\s\S]*(?=\n\n### Diario)/, titles)
  const again = await follow({ own, committed: [1] })
  assert.equal(again.store.get('plan.md'), 'It is simple.\n\n- [x] 1. One\n- [ ] 2. Two')
  assert.match(again.comment(), /\n- \*\*Construcción\*\*\n {2}- \[x\] 1\. One\n/)
  // One from before the groups, and one from before the program had its steps.
  const old = `- [x] 1. One\n- [ ] 2. Two\n- [ ] ${OWN.join('\n- [ ] ')}`
  assert.equal(agentPlan(old), '- [x] 1. One\n- [ ] 2. Two')
  assert.equal(agentPlan('- [x] 1. One\n- [ ] 2. Two'), '- [x] 1. One\n- [ ] 2. Two')
})

test('on a real console a step begins in bold and closes in grey, with no other colour', async () => {
  const { diary, committed, read } = await follow({ isTTY: true })
  assert.ok(read().includes('\n\x1b[1m16:24 ▶ Paso 1/5: One\x1b[0m\n'))
  committed.push(1, 2)
  diary.state.isBuilt = true
  await diary.sync()
  const shown = read()
  assert.ok(shown.includes('\n\x1b[1m16:24 ▷ Paso 3/5: Revisión interna\x1b[0m\n'))
  assert.ok(shown.includes('\x1b[90m16:24 ✓ Pasos 1 y 2 terminados (0 s)\x1b[0m\n'))
})

test('the group that is not being done now is grey', async () => {
  const first = await follow({ isTTY: true })
  const building = first.read()
  const steps = '\nConstrucción\n[ ] 1. One\n[ ] 2. Two\n\x1b[90mEntrega\n[ ] 3. '
  assert.ok(building.includes(steps), building)
  first.committed.push(1, 2)
  first.diary.state.isBuilt = true
  await first.diary.sync()
  // Cut in the review and started again.
  const again = await follow({ own: first.comment(), committed: [1, 2], isTTY: true })
  const delivering = again.read()
  const groups = '\x1b[90mConstrucción\n[✓] 1. One\n[✓] 2. Two\x1b[0m\nEntrega\n[ ] 3. '
  assert.ok(delivering.includes(groups), delivering)
  assert.doesNotMatch(delivering, /Código terminado/)
})

test('a fix after the merge is part of the last step', () => {
  const count = (state) => countSteps(TWO, { isBuilt: true, ...state })
  assert.equal(count({ pr: 50 }).next.number, 4)
  assert.equal(count({ merged: 'x' }).next.number, 5)
  assert.equal(count({ repairs: 1, merged: null, pr: null, isReviewed: false }).next.number, 5)
  assert.equal(count({ merged: 'x', isWorking: true }).next, null)
  assert.equal(fullPlan('No steps yet', {}), 'No steps yet')
})

test('E2: the total and the step stay while the CI is fixed, until staging', async () => {
  const w = world({ ci: ['e2e', 'left'] })
  await w.run()
  const shown = w.shown()
  assert.deepEqual(shown.match(/[▶▷✓] Pasos? .*/g), [
    ...['✓ Paso 1 terminado', '▷ Paso 2/4: Revisión interna', '✓ Paso 2 terminado (0 s)'],
    ...['▷ Paso 3/4: PR: tests y comentarios, hasta fusionarla', '✓ Paso 3 terminado (1 min)'],
    ...['▷ Paso 4/4: Comprobar que funciona en staging', '✓ Paso 4 terminado (0 s)'],
  ])
  assert.doesNotMatch(shown, /\n\n\n/)
})
