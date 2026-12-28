import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from '../go.console.mjs'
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
async function follow({ own, committed = [], isTTY = false } = {}) {
  let time = new Date(2026, 11, 28, 16, 24).getTime()
  let shown = ''
  let saved = own
  const store = new Map(own ? [] : [['plan.md', TWO]])
  const files = {
    read: (name) => store.get(name) ?? '',
    write: (name, text) => store.set(name, text),
    remove: (name) => store.delete(name),
  }
  const now = () => new Date(time)
  const out = { isTTY, write: (text) => (shown += text) }
  const diary = await openDiary({
    ...{ ticket: { number: 1 }, branch: 'b', files, now, view: createConsole({ out, now }) },
    folder: { committedSteps: () => committed },
    gh: {
      saveComment: async ({ body }) => {
        saved = body
      },
    },
    own: own && { id: 1, body: own },
  })
  diary.begin()
  await diary.sync()
  return {
    ...{ diary, store, committed },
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
    `Plan
It is simple.

Construcción
[ ] 1. One
[ ] 2. Two
Entrega
[ ] ${OWN.join('\n[ ] ')}

16:24 ▶ Paso 1 de 5: One
`,
  )
  pass(7)
  store.set('diary.md', '✓ It is done')
  // Written but with no commit: it is not closed yet.
  await diary.sync()
  assert.equal(read(), '16:31 ✓ It is done\n')
  committed.push(1)
  await diary.sync()
  assert.equal(read(), '[✓] Paso 1 de 5 · 7 min\n\n16:31 ▶ Paso 2 de 5: Two\n')
})

test('steps done together close in one line, and one done before its turn says no time', async () => {
  const together = await follow()
  together.read()
  together.pass(3)
  together.committed.push(1, 2)
  await together.diary.sync()
  // The review only begins when the agent has finished.
  assert.equal(together.read(), '[✓] Pasos 1 y 2 de 5 · 3 min\n')
  together.diary.state.isBuilt = true
  await together.diary.sync()
  assert.equal(together.read(), '\n16:27 ▷ Paso 3 de 5: Revisión interna\n')
  const early = await follow()
  early.read()
  early.committed.push(2)
  await early.diary.sync()
  assert.equal(early.read(), '[✓] Paso 2 de 5\n')
})

test('E3: resumed, what is done is marked in the plan and the total is the same', async () => {
  const first = await follow()
  first.committed.push(1)
  await first.diary.sync()
  const again = await follow({ own: first.comment(), committed: [1] })
  const shown = again.read()
  assert.match(shown, /\[✓\] 1\. One\n\[ \] 2\. Two\nEntrega\n\[ \] 3\. Revisión interna\n/)
  assert.ok(shown.endsWith('\n\n16:24 ▶ Paso 2 de 5: Two\n'), shown)
  assert.doesNotMatch(shown, /\[✓\] Paso/)
  assert.match(again.comment(), /▶ Se retoma: 1 de 5 pasos/)
  assert.equal(again.comment().match(/▶ Paso 2 de 5/g).length, 1)
})

test('the comment has the whole count, and plan.md only the steps of the agent', async () => {
  const { comment, store } = await follow()
  const group = (name, steps) => `**${name}**\n- [ ] ${steps.join('\n- [ ] ')}\n\n`
  const groups = group('Construcción', ['1. One', '2. Two']) + group('Entrega', OWN)
  assert.ok(comment().includes(`It is simple.\n\n${groups}### Diario`), comment())
  assert.equal(store.get('plan.md'), TWO)
  const { plan } = parseComment(comment())
  assert.equal(plan, 'It is simple.\n\n- [ ] 1. One\n- [ ] 2. Two')
  // One from before the groups, and one from before the program had its steps.
  const old = `- [x] 1. One\n- [ ] 2. Two\n- [ ] ${OWN.join('\n- [ ] ')}`
  assert.equal(agentPlan(old), '- [x] 1. One\n- [ ] 2. Two')
  assert.equal(agentPlan('- [x] 1. One\n- [ ] 2. Two'), '- [x] 1. One\n- [ ] 2. Two')
})

test('on a real console the icons of a step are cyan and its title is bold', async () => {
  const { diary, committed, read } = await follow({ isTTY: true })
  assert.ok(read().includes('16:24 \x1b[36m▶\x1b[0m Paso 1 de 5: \x1b[1mOne\x1b[0m\n'))
  committed.push(1, 2)
  diary.state.isBuilt = true
  await diary.sync()
  const shown = read()
  assert.ok(shown.includes('\x1b[36m▷\x1b[0m Paso 3 de 5: \x1b[1mRevisión interna\x1b[0m\n'))
  assert.ok(shown.includes('\x1b[90m[\x1b[0m\x1b[32m✓\x1b[0m\x1b[90m] Pasos 1 y 2 de 5'))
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
  assert.deepEqual(shown.match(/(?:[▶▷] |\[✓\] )Pasos? .*/g), [
    ...['[✓] Paso 1 de 4', '▷ Paso 2 de 4: Revisión interna', '[✓] Paso 2 de 4 · 0 s'],
    ...['▷ Paso 3 de 4: PR: tests y comentarios, hasta fusionarla', '[✓] Paso 3 de 4 · 1 min'],
    ...['▷ Paso 4 de 4: Comprobar que funciona en staging', '[✓] Paso 4 de 4 · 0 s'],
  ])
  assert.doesNotMatch(shown, /\n\n\n/)
})
