import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stripVTControlCharacters } from 'node:util'
import { createConsole } from './go.console.mjs'

/** What a console of that width shows of what `write` does. */
function shown(write, { isTTY = true, columns = 40 } = {}) {
  let text = ''
  const out = { isTTY, columns, write: (more) => (text += more) }
  write(createConsole({ out, now: () => 0 }))
  return stripVTControlCharacters(text)
}

test('E4: a long line of the diary breaks at a space and goes on below its text', () => {
  const words = (count) => Array(count).fill('palabra').join(' ')
  const entry = `01:52 ✓ ${words(15)}`
  const write = (view) => view.entry(entry)
  assert.equal(shown(write, { columns: 80 }), `01:52 ✓ ${words(9)}\n        ${words(6)}\n`)
  assert.equal(shown(write, { isTTY: false }), `${entry}\n`)
})

test('a decision keeps its own lines, each one below its text', () => {
  const entry =
    '01:58 ◆ DECISIÓN  ¿vale la invitación de antes?\nElijo: sí. Porque: es de la empresa'
  const expected = `01:58 ◆ DECISIÓN  ¿vale la invitación
        de antes?
      Elijo: sí. Porque: es de la
      empresa
`
  assert.equal(
    shown((view) => view.entry(entry)),
    expected,
  )
})

test('a step goes on below its text, never below its box, and a dash below its own', () => {
  const building = 'Construcción\n[✓] 1. Las líneas largas se cortan entre palabras'
  const delivery = 'Entrega\n[ ] 12. Comprobar que funciona en staging'
  const expected = `Construcción
[✓] 1. Las líneas largas se cortan
       entre palabras
Entrega
[ ] 12. Comprobar que funciona en
        staging
`
  assert.equal(
    shown((view) => view.steps({ building, delivery })),
    expected,
  )
  assert.equal(
    shown((view) => view.log('- Abre la ficha de una persona, en «Accesos»')),
    '- Abre la ficha de una persona, en\n  «Accesos»\n',
  )
})

test('a word longer than the console stays whole', () => {
  const address = `https://stg.example/${'a'.repeat(40)}`
  assert.equal(
    shown((view) => view.log(`Mira ${address} ahora`)),
    `Mira\n${address}\nahora\n`,
  )
  assert.equal(
    shown((view) => view.entry(`01:52 ✓ ${address}`)),
    `01:52 ✓ ${address}\n`,
  )
})
