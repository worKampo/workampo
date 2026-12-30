import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from '../ticket/ticket.test-support.mjs'
import { tryText } from './notice.mjs'

/** A ticket done with that try.md: what its console says last, and its notice. */
async function finish(text) {
  const build = ({ store, usual }) => {
    usual()
    store.set('try.md', text)
  }
  const { run, shown, notices } = world({ agent: { build: [build] } })
  await run()
  const [, last] = shown().split(/Funciona en staging\. .*\n/)
  return { last, notice: notices[0].body }
}

const textFor = (text) =>
  tryText({ files: { read: () => text }, person: { staging: 'https://stg.example' } })

test('E1: a ticket that works says how to try it, without the decisions, which the notice keeps', async () => {
  const { last, notice } = await finish(`/companies

Ya se puede aceptar.
- Mira el equipo
- Mira los accesos
◆ La invitación vale siempre
  aunque quien la envió ya no esté
`)
  assert.equal(
    last,
    `
#412 Aceptar una invitación
Para probarlo: https://stg.example/companies
Ya se puede aceptar.
- Mira el equipo
- Mira los accesos
`,
  )
  assert.match(notice, /◆ La invitación vale siempre\n {2}aunque quien/)
})

test('E2: a ticket without a screen says so in one line', async () => {
  const text = 'Sin pantalla que probar: solo cambia\nla consola\n- Lanza una cola\n◆ Va en gris'
  const { last, notice } = await finish(text)
  const why = 'Sin pantalla que probar: solo cambia la consola'
  assert.equal(last, `\n#412 Aceptar una invitación\n${why}\n`)
  assert.match(notice, /- Lanza una cola/)
})

test('a decision takes away only its own lines', () => {
  const text = '/a\n\nUno.\n- ◆ Una decisión\n  que sigue\n- Dos\n\n◆ Otra\n\nTres.'
  assert.equal(textFor(text), 'Para probarlo: https://stg.example/a\nUno.\n- Dos\n\nTres.')
})

test('the points of a numbered list are points too', () => {
  const text = '/a\n◆ Una decisión\n1. Uno\n2. ◆ Otra\n   que sigue\n3) Tres'
  assert.equal(textFor(text), 'Para probarlo: https://stg.example/a\n1. Uno\n3) Tres')
  const noScreen = 'Sin pantalla que probar: solo cambia\nla consola\n1. Lanza una cola'
  assert.equal(textFor(noScreen), 'Sin pantalla que probar: solo cambia la consola')
})

test('a ticket from before try.md says that there is no address', () => {
  assert.equal(textFor(''), 'No hay una pantalla apuntada para probarlo.')
  assert.equal(textFor('Mira el equipo'), 'Para probarlo:\nMira el equipo')
})
