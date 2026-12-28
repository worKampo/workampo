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
  const end = `10:02 ✓ Corregido: ${line}\n10:02 ✓ Revisión interna: 1 fallo encontrado y corregido\n[✓] `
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

test('cut while it was fixing, what the review found is not counted twice', async () => {
  const cut = ({ store, usual }) => {
    fixes('a')({ store, usual })
    throw new Error('cut')
  }
  const first = world({ agent: { review: [finds('fallo', 'fallo')], fix: [cut] } })
  await assert.rejects(first.run(), /cut/)
  const agent = { review: [finds('fallo')], fix: [fixes('b')] }
  const second = world({ own: first.comment(), agent })
  second.store.set('pr.md', 'feat: x\n\nIt does x.')
  second.store.set('diary.md', first.store.get('diary.md'))
  await second.run()
  assert.match(second.comment(), /Revisión interna: 2 fallos encontrados y corregidos/)
})
