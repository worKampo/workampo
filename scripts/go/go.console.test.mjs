import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from './go.console.mjs'

const MINUTE = 60_000
const ESC = '\x1b'
const ERASE = `\r${ESC}[2K`
const grey = (text) => `${ESC}[90m${text}${ESC}[0m`

function open({ isTTY = true, columns = 80 } = {}) {
  let text = ''
  let time = 0
  const out = { isTTY, columns, write: (more) => (text += more) }
  const view = createConsole({ out, now: () => time })
  return {
    view,
    pass: (minutes) => {
      time += minutes * MINUTE
      view.tick()
    },
    // What was written since the last time.
    read: () => {
      const read = text
      text = ''
      return read
    },
  }
}

test('only the icon has colour, and DECISIÓN is bold', () => {
  const { view, read } = open()
  view.entry('01:52 ✓ API: aceptar')
  assert.equal(read(), `01:52 ${ESC}[32m✓${ESC}[0m API: aceptar\n`)
  view.entry('01:58 ◆ DECISIÓN  ¿vale?\nElijo: sí')
  const decision = `01:58 ${ESC}[33m◆${ESC}[0m${ESC}[1m DECISIÓN${ESC}[0m  ¿vale?\n      Elijo: sí\n`
  assert.equal(read(), decision)
})

test('the grey line says phase, step, time and what it does, and stays below what is written', () => {
  const { view, pass, read } = open()
  view.step({ next: { number: 2 }, all: 5 })
  view.phase('Construyendo')
  view.doing('edita accept-invitation.ts')
  read()
  pass(24)
  const line = grey('Construyendo · paso 2 de 5 · 24 min · edita accept-invitation.ts')
  assert.equal(read(), `${ERASE}${line}`)
  view.entry('01:58 · uno\ndos')
  assert.equal(read(), `${ERASE}01:58 · uno\n      dos\n${ERASE}${line}`)
})

test('a phase that ends leaves how long it took', () => {
  const { view, pass, read } = open()
  view.phase('Revisión')
  pass(6)
  read()
  assert.equal(view.phase('Esperando a la CI', 'falta e2e'), 'Revisión')
  const now = `${ERASE}${grey('Esperando a la CI · 0 s · falta e2e')}`
  assert.equal(read(), `${ERASE}${grey('Revisión · 6 min')}\n${now}`)
  // The same phase again goes on, with its time.
  pass(65)
  read()
  view.phase('Esperando a la CI', 'falta check')
  assert.equal(read(), `${ERASE}${grey('Esperando a la CI · 1 h 5 min · falta check')}`)
})

test('the grey line is cut to the console and never takes two', () => {
  const { view, read } = open({ columns: 20 })
  view.phase('Construyendo')
  read()
  view.doing('edita un-nombre\nmuy-largo.ts')
  assert.equal(read(), `${ERASE}${grey('Construyendo · 0 s')}`)
})

test('what it does is what is cut, never the phase, the step nor the times', () => {
  const { view, pass, read } = open({ columns: 61 })
  view.step({ next: { number: 2 }, all: 4 })
  view.phase('Construyendo')
  pass(5)
  view.doing('Prueba los commits de\notras personas', 5 * MINUTE)
  read()
  pass(2 / 3)
  const line = 'Construyendo · paso 2 de 4 · 5 min · Prueba los commi… · 40 s'
  assert.equal(read(), `${ERASE}${grey(line.replace('commi…', 'comm…'))}`)
  // The next one begins from zero, and thinks fits whole.
  view.doing('piensa', (5 + 2 / 3) * MINUTE)
  assert.equal(read(), `${ERASE}${grey('Construyendo · paso 2 de 4 · 5 min · piensa · 0 s')}`)
})

test('without a real console: a line for each phase, another every five minutes, no codes', () => {
  const { view, pass, read } = open({ isTTY: false })
  view.phase('Construyendo')
  view.doing('busca')
  for (let i = 0; i < 9; i++) pass(1)
  view.entry('01:52 ✓ API')
  view.phase('Revisión')
  view.phase(null)
  assert.deepEqual(read().split('\n'), [
    ...['Construyendo', 'Construyendo · 5 min · busca', '01:52 ✓ API'],
    ...['Construyendo · 9 min → Revisión', 'Revisión · 0 s', ''],
  ])
})

test('a console that fails does not stop the work', () => {
  const out = {
    isTTY: true,
    write() {
      throw new Error('closed')
    },
  }
  const view = createConsole({ out })
  view.phase('Revisión')
  view.entry('01:52 ✓ API')
  view.phase(null)
})
