import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from '../ticket/ticket.test-support.mjs'
import { parseAnswers } from './external.answers.mjs'

const by = (login, more) => ({ user: { login: `${login}[bot]` }, body: 'Look', ...more })
const onCode = (login, ...ids) => ids.map((id) => by(login, { id, path: 'a.ts', line: 1 }))
/** A review with those comments on the code, and an agent that ends with those lines. */
const reviewed = ({ login = 'coderabbitai', ids, lines, isFixed, ...more }) => {
  const fix = ({ store, usual }) => {
    if (isFixed) usual()
    store.set('answers.md', lines.join('\n'))
  }
  return world({
    ...{ reviews: [by(login)], onCode: onCode(login, ...ids), agent: { fix: [fix] } },
    ...more,
  })
}
const FIXED = '- 11 corregido 1b69b8e2:ahora se dice también la hora'
const DISMISSED = '- 12 descartado: pide avisar → el ticket lo pide así'

test('the console and the ticket say how many comments were fixed and dismissed, and why', async () => {
  const w = reviewed({ ids: [11, 12], lines: [FIXED, DISMISSED], isFixed: true })
  await w.run()
  const lines = [
    '10:02 ! CodeRabbit deja 2 comentarios: los miro',
    '10:02 ✓ Comentarios de CodeRabbit mirados: 1 corregido y subido, 1 descartado',
    '· pide avisar → no era problema: el ticket lo pide así',
  ]
  assert.ok(w.comment().includes(lines.join('  \n')), w.comment())
  assert.match(w.shown(), /1 descartado\n {6}· pide avisar/)
  assert.match(w.store.get('external.md'), /### Comment 11 · a.ts:1/)
})

test('a comment the agent says nothing of is told, and what is in the summary has no number', async () => {
  const lines = ['resumen descartado: pide otro nombre → es el del glosario']
  const w = reviewed({ ids: [11], lines })
  await w.run()
  assert.match(w.comment(), /1 descartado\. Queda 1 sin responder {2}\n· pide otro nombre/)
})

test('a line is read however it is marked, and the last one of a comment counts', () => {
  const read = (text) => parseAnswers(text)[0]
  const fixed = { id: 11, isFixed: true, commit: '1b69b8e2', said: '', text: '`a` ya no falla' }
  assert.deepEqual(read('11 corregido 1b69b8e2: `a` ya no falla'), fixed)
  assert.deepEqual(read('* **11** Corregido en `1b69b8e2`: `a` ya no falla'), fixed)
  assert.equal(read('11 corregido: sin commit').commit, undefined)
  assert.equal(read('12 descartado: ya se hace').text, 'ya se hace')
  assert.deepEqual(parseAnswers('He mirado los 2 comentarios.\n\n'), [])
  const twice = parseAnswers('11 descartado: a → b\n11 corregido 1b69b8e2: c')
  assert.deepEqual([twice.length, twice[0].isFixed], [1, true])
})
