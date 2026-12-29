import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isFixEntry, parseEntries } from '../go.diary.mjs'
import { ciVerdict, waitText } from './ticket.pr.mjs'
import { checks, world } from './ticket.test-support.mjs'

test('the diaries from before are still read', () => {
  const old = '✗ Se podía aceptar dos veces → corregido'
  assert.deepEqual(parseEntries(`${old}\n`), [old])
  assert.deepEqual([old, `10:02 ${old}`, '✓ Corregido: x'].map(isFixEntry), [true, true, true])
  assert.deepEqual(['✗ La CI falla en e2e: lo arreglo', '✓ API'].map(isFixEntry), [false, false])
})

test('a part of the tests in red while the others run is said, and not that it is left', () => {
  const part = (name, more) => ({
    id: 1,
    name,
    status: 'completed',
    conclusion: 'success',
    ...more,
  })
  const red = part('e2e (web-2-of-5)', { conclusion: 'failure', started_at: '2026-12-28T10:12' })
  const said = (...all) => waitText(ciVerdict([...checks('left'), ...all]))
  assert.equal(said(red), 'ha fallado una parte de e2e, espera a las demás')
  assert.equal(said(part('e2e (web-1-of-5)')), 'falta e2e')
  // Its plan runs again: that red part is of the run before.
  assert.equal(said(red, part('e2e (plan)', { status: 'in_progress' })), 'falta e2e')
  assert.equal(
    waitText({ missing: ['check', 'e2e', 'CodeQL'], broken: ['e2e'] }),
    'ha fallado una parte de e2e, espera a las demás; faltan check, CodeQL',
  )
  assert.equal(waitText({ missing: [], broken: [] }), 'falta que GitHub la fusione')
})

test('once merged it says that the deploy begins, and it ends counting in singular', async () => {
  const decide = ({ store, usual }) => {
    usual()
    store.set('diary.md', '◆ DECISIÓN blue\n')
  }
  const w = world({ agent: { build: [decide] } })
  await w.run()
  assert.match(w.shown(), /▷ Paso 4\/4: .*\n10:02 Empieza el despliegue a staging\n/)
  assert.match(w.shown(), /· 1 decisión para revisar · 0 intervenciones\n\nPara probarlo: /)
  const again = world({ own: w.comment() })
  await again.run()
  assert.match(again.shown(), /· 1 intervención\n\nNo hay una pantalla/)
})
