import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stripVTControlCharacters } from 'node:util'
import { createConsole } from './console.mjs'

const MINUTE = 60_000
const ESC = '\x1b'
const ERASE = `\r${ESC}[J`
const [HIDE, SHOW] = [`${ESC}[?25l`, `${ESC}[?25h`]
const grey = (text) => `${ESC}[90m${text}${ESC}[0m`
/** The grey line, drawn over the one before. `turn` is its symbol. */
const drawn = (text, turn = '⠋') => `\r${grey(`${turn} ${text}`)}${ESC}[J\r`

function open({ isTTY = true, columns = 80 } = {}) {
  let text = ''
  let time = 0
  const out = { isTTY, columns, write: (more) => (text += more) }
  const view = createConsole({ out, now: () => time })
  return {
    view,
    pass: (minutes) => {
      time += Math.round(minutes * MINUTE)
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

test('the grey line says the phase and what it does, each with its time, and stays below what is written', () => {
  const { view, pass, read } = open()
  view.phase('Construyendo')
  view.doing('edita accept-invitation.ts')
  read()
  pass(24)
  const line = 'Construyendo (24:00) · edita accept-invitation.ts'
  assert.equal(read(), `${grey('⠙')}\r${drawn(line, '⠙')}`)
  view.entry('01:58 · uno\ndos')
  assert.equal(read(), `${ERASE}01:58 · uno\n      dos\n${drawn(line, '⠙')}`)
})

test('each turn writes only the symbol, and the text only when it changes', () => {
  const { view, pass, read } = open()
  view.phase('Revisando')
  view.doing('lee a.ts', 0)
  read()
  const turns = [...'⠙⠹⠸⠼⠴⠦⠧⠇⠏⠋']
  for (const turn of turns) {
    pass(0)
    assert.equal(read(), `${grey(turn)}\r`)
  }
  pass(1 / 60)
  assert.equal(read(), `${grey('⠙')}\r${drawn('Revisando (0:01) · lee a.ts (0:01)', '⠙')}`)
})

test('E3: a time that runs is a clock, and one that has ended has its units', () => {
  const times = [
    [5 / 60, '0:05', '5 s'],
    [4 + 5 / 60, '4:05', '4 min'],
    [12 + 40 / 60, '12:40', '12 min'],
    [62 + 40 / 60, '1:02:40', '1 h 2 min'],
  ]
  for (const [minutes, running, ended] of times) {
    const { view, pass, read } = open()
    view.phase('Revisando')
    view.doing('lee a.ts', 0)
    pass(minutes)
    assert.ok(read().includes(`Revisando (${running}) · lee a.ts (${running})`), running)
    view.phase(null)
    // The line that moves goes away: only what ended stays.
    assert.equal(read(), `${ERASE}${grey(`Revisando (${ended})`)}\n${SHOW}`)
  }
})

test('the cursor is hidden while it turns and always comes back', () => {
  const { view, pass, read } = open()
  view.phase('Revisando')
  assert.equal(read(), `${HIDE}${drawn('Revisando (0:00)')}`)
  view.phase('Esperando los tests')
  assert.ok(!read().includes(SHOW))
  view.phase(null)
  assert.ok(read().endsWith(SHOW))
  // Cut in the middle, as Ctrl+C or a failure do.
  view.phase('Revisando')
  read()
  view.close()
  assert.equal(read(), `${ERASE}${SHOW}`)
  pass(0)
  view.close()
  assert.equal(read(), '')
})

test('a phase that ends leaves how long it took', () => {
  const { view, pass, read } = open()
  view.phase('Revisando')
  pass(6)
  read()
  assert.equal(view.phase('Esperando los tests', 'falta e2e'), 'Revisando')
  const now = drawn('Esperando los tests (0:00) · falta e2e', '⠙')
  assert.equal(read(), `${ERASE}${grey('Revisando (6 min)')}\n${now}`)
  // The same phase again goes on, with its time.
  pass(65)
  read()
  view.phase('Esperando los tests', 'falta check')
  assert.equal(read(), drawn('Esperando los tests (1:05:00) · falta check', '⠹'))
})

test('a phase that changes its name begins from zero, keeps what it does and leaves no line', () => {
  const { view, pass, read } = open()
  view.phase('Preparando')
  view.doing('escribe el plan', 0)
  pass(2)
  read()
  view.rename('Construyendo')
  assert.equal(read(), drawn('Construyendo (0:00) · escribe el plan (2:00)', '⠙'))
  // E3: the same from the code to its delivery.
  view.doing('Escribe qué probar', 2 * MINUTE)
  pass(1)
  read()
  view.rename('Preparando la entrega')
  const line = 'Preparando la entrega (0:00) · Escribe qué probar (1:00)'
  assert.equal(read(), drawn(line, '⠹'))
})

/** What a person sees at the end: each erase takes away the grey line, always the last one. */
const seen = (text) => {
  const parts = text.split(ERASE)
  const last = parts.pop()
  const kept = parts.map((part) => part.slice(0, part.lastIndexOf('\n') + 1))
  return stripVTControlCharacters([...kept, last].join('')).replaceAll('\r', '')
}

test('E2: the grey line is next to the last one in a step, and apart once it closes', () => {
  const { view, pass, read } = open()
  let all = ''
  const shown = () => {
    all += read()
    return seen(all)
  }
  view.phase('Construyendo')
  view.entry('08:16 ▶ Paso 1/5: One')
  view.entry('08:24 ✓ It is done')
  assert.ok(shown().endsWith('Paso 1/5: One\n08:24 ✓ It is done\n⠋ Construyendo (0:00)'))
  view.closed({ numbers: [1], since: 0 })
  assert.match(shown(), /✓ Paso 1 terminado \(0 s\)\n\n⠋ Construyendo \(0:00\)$/)
  pass(0)
  view.gap()
  view.entry('08:25 ▶ Paso 2/5: Two')
  assert.match(shown(), /terminado \(0 s\)\n\n08:25 ▶ Paso 2\/5: Two\n⠙ Construyendo \(0:00\)$/)
})

test('E1: a ticket begins in bold after two blank lines, with one below', () => {
  const { view, read } = open()
  view.place({ at: 1, all: 2 })
  const place = (at) => `${ESC}[1mTicket ${at}/2 ${'─'.repeat(40)}${ESC}[0m\n`
  const title = (text) => `\n${ESC}[1m${text}${ESC}[0m\n`
  view.title('#408 One')
  assert.equal(read(), `${place(1)}${title('#408 One')}`)
  view.gap()
  view.place({ at: 2, all: 2 })
  view.title('#732 Two')
  assert.equal(read(), `\n\n${place(2)}${title('#732 Two')}`)
})

test('the grey line is cut to the console and never takes two', () => {
  const { view, read } = open({ columns: 22 })
  view.phase('Construyendo')
  read()
  view.doing('edita un-nombre\nmuy-largo.ts')
  // Not even the shortest cut fits: it stays as it was.
  assert.equal(read(), '')
})

test('what it does is what is cut, never the phase nor the times', () => {
  const { view, pass, read } = open({ columns: 51 })
  view.phase('Construyendo')
  pass(5)
  view.doing('Prueba los commits de\notras personas', 5 * MINUTE)
  read()
  pass(2 / 3)
  const line = 'Construyendo (5:40) · Prueba los commits… (0:40)'
  assert.equal(read(), `${grey('⠹')}\r${drawn(line, '⠹')}`)
  // The next one begins from zero, and thinks fits whole.
  view.doing('piensa', (5 + 2 / 3) * MINUTE)
  assert.equal(read(), drawn('Construyendo (5:40) · piensa (0:00)', '⠹'))
})

test('without a real console: a line for each phase, another every five minutes, no codes', () => {
  const { view, pass, read } = open({ isTTY: false })
  view.phase('Construyendo')
  view.doing('busca')
  for (let i = 0; i < 9; i++) pass(1)
  view.entry('01:52 ✓ API')
  view.phase('Revisando')
  view.phase(null)
  assert.deepEqual(read().split('\n'), [
    ...['Construyendo', 'Construyendo (5:00) · busca', '01:52 ✓ API'],
    ...['Construyendo (9 min) → Revisando', 'Revisando (0 s)', ''],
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
  view.phase('Revisando')
  view.entry('01:52 ✓ API')
  view.phase(null)
})
