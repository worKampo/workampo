import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fixPrompt } from '../ticket/ticket.prompts.mjs'
import { world } from '../ticket/ticket.test-support.mjs'
import { reviewText } from './review.mjs'

const finds =
  (...kinds) =>
  ({ store }) =>
    void store.set('review.md', kinds.map((kind) => `- [${kind}] Something\n`).join(''))
const fixes =
  (...lines) =>
  ({ store, usual }) => {
    usual()
    store.set('diary.md', lines.map((line) => `✓ Corregido: ${line}\n`).join(''))
  }
const reviewed = async (agent) => {
  const w = world({ agent })
  await w.run()
  return w.comment().match(/✓ Revisión interna: (.*?) *\n/)[1]
}

test('E5: what the review finds and is fixed begins with ✓ Corregido, and is counted', async () => {
  const line = 'se podía aceptar dos veces, en lo que acababa de escribir'
  const w = world({ agent: { review: [finds('fallo')], fix: [fixes(line)] } })
  await w.run()
  const end = `10:02 ✓ Corregido: ${line}\n10:02 ✓ Revisión interna: 1 fallo encontrado y corregido\n10:02 ✓ Paso 2 terminado`
  assert.ok(w.shown().includes(end), w.shown())
  assert.doesNotMatch(w.shown(), /✗/)
  assert.match(fixPrompt({ number: 1, file: 'x', what: 'y' }), /✓ Corregido: .*ya estaba así/)
})

test('the line that closes the review says how it went, also after two passes', async () => {
  assert.equal(await reviewed({}), 'sin fallos')
  const twice = { review: [finds('seguridad'), finds('fallo')], fix: [fixes('a'), fixes('b')] }
  assert.equal(await reviewed(twice), '2 fallos encontrados y corregidos')
  const some = { review: [finds('fallo', 'fallo', 'fallo')], fix: [fixes('a', 'b')] }
  assert.equal(await reviewed(some), '3 fallos encontrados, 2 corregidos')
  // What the first pass dismissed is still found, and not fixed.
  const first = finds('seguridad', 'fallo', 'fallo')
  const both = { review: [first, finds('fallo')], fix: [fixes('a', 'b'), fixes('c')] }
  assert.equal(await reviewed(both), '4 fallos encontrados, 3 corregidos')
  // Nor do several lines for one problem hide that another was dismissed.
  const lines = { review: [finds('seguridad'), finds('fallo')], fix: [fixes('a', 'b'), () => {}] }
  assert.equal(await reviewed(lines), '2 fallos encontrados, 1 corregido')
  const none = { review: [finds('fallo')], fix: [() => {}] }
  assert.equal(await reviewed(none), '1 fallo encontrado, nada que corregir')
  const unsaid = reviewText({ found: 2, fixed: 0, isChanged: true })
  assert.equal(unsaid, '2 fallos encontrados, corregido lo que era cierto')
})

/** The comment of the same ticket, started again from the one it had. */
async function resumed(own, { agent, diary = '' } = {}) {
  const w = world({ own, agent })
  w.store.set('pr.md', 'feat: x\n\nIt does x.')
  w.store.set('diary.md', diary)
  await w.run()
  return w.comment()
}

test('cut while it was fixing, what the review found is not counted twice', async () => {
  const cutAfter = async (found, fixed) => {
    const cut = (context) => {
      fixed(context)
      throw new Error('cut')
    }
    const first = world({ agent: { review: [found], fix: [cut] } })
    await assert.rejects(first.run(), /cut/)
    const agent = { review: [finds('fallo')], fix: [fixes('c')] }
    return resumed(first.comment(), { agent, diary: first.store.get('diary.md') })
  }
  const two = /Revisión interna: 2 fallos encontrados y corregidos/
  assert.match(await cutAfter(finds('fallo', 'fallo'), fixes('a')), two)
  // One problem fixed in several lines is still one, and then it finds another.
  assert.match(await cutAfter(finds('fallo'), fixes('a', 'b')), two)
})

test('cut as the pass after a security problem begins, it still says the code changed', async () => {
  let saved
  const review = ({ usual }) => {
    saved = first.comment()
    usual()
  }
  // Its fix has no line in the diary: only what was saved knows of it.
  const agent = { review: [finds('seguridad'), review], fix: [({ usual }) => void usual()] }
  const first = world({ agent })
  await first.run()
  assert.match(await resumed(saved), /1 fallo encontrado, corregido lo que era cierto/)
})
