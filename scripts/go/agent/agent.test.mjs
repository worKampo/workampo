import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from '../console/console.mjs'
import { claudeReader } from './agent.claude.mjs'
import { cleanEnv, runAgent } from './agent.mjs'

test('any program that reads its orders is an agent, and it gets no credential', async () => {
  process.env.SOME_TOKEN = 'secret'
  const result = await runAgent({
    line: `node -p require('fs').readFileSync(0,'utf8')+process.env.SOME_TOKEN`,
    ...{ prompt: 'do it, token: ', cwd: process.cwd() },
  })
  delete process.env.SOME_TOKEN
  assert.equal(result.isOk, true)
  assert.equal(result.text, 'do it, token: undefined')
})

test('the subscription is used: a key that would be charged does not reach the agent', () => {
  const env = { ANTHROPIC_API_KEY: 'x', GH_TOKEN: 'x', CLAUDE_CONFIG_DIR: 'dir', Path: 'p' }
  assert.deepEqual(cleanEnv(env), { CLAUDE_CONFIG_DIR: 'dir', Path: 'p' })
})

const read = (...events) => {
  const reader = claudeReader()
  for (const event of events) reader.line(JSON.stringify(event))
  return reader.result()
}
const limit = (info) => ({ type: 'rate_limit_event', rate_limit_info: info })

test('an agent that starts to use paid usage is cut at once, still at work', async () => {
  const event = `{type:'rate_limit_event',rate_limit_info:{isUsingOverage:true}}`
  const result = await runAgent({
    // Without the cut it would never end.
    line: `node -e console.log(JSON.stringify(${event}));setInterval(String,1000)`,
    ...{ prompt: 'x', cwd: process.cwd(), reader: claudeReader() },
  })
  assert.match(result.fatal, /cobrar/)
  assert.equal(result.isOk, false)
})

test('the console is told what Claude does, and never the text of a command', () => {
  const told = []
  const reader = claudeReader({ doing: (t) => told.push(t), note: (t) => told.push(`! ${t}`) })
  const use = (name, input) => ({
    type: 'assistant',
    message: { content: [{ type: 'tool_use', name, input }] },
  })
  const run = (command) => use('Bash', { command })
  const events = [
    use('Edit', { file_path: 'src\\web\\accept-invitation.ts' }),
    use('Read', { file_path: '/dev/a.ts' }),
    use('Write', { file_path: 'b.ts' }),
    use('Read', { file_path: 'home.png' }),
    use('Grep', { pattern: 'x' }),
    run('pnpm --filter @workampo/core exec vitest run x'),
    run('git add . && git commit -m "x"'),
    run('some-program --with something-private'),
    use('Bash'),
    use('Agent', { prompt: 'x' }),
    { type: 'assistant', message: { content: [{ type: 'text', text: 'Hi' }] } },
    { type: 'assistant' },
    { type: 'system', subtype: 'compact_boundary' },
  ]
  for (const event of events) assert.equal(reader.line(JSON.stringify(event)), true)
  assert.deepEqual(told, [
    ...['edita accept-invitation.ts', 'lee a.ts', 'crea b.ts', 'mira la pantalla', 'busca'],
    ...['pasa las pruebas', 'hace un commit', 'ejecuta una orden', 'ejecuta una orden'],
    ...Array(3).fill('pide ayuda a otro agente'),
    '! Resume el contexto y sigue',
  ])
})

test('that it sums up the context is said once for each ticket, whatever its agents', () => {
  let shown = ''
  const view = createConsole({ out: { write: (text) => (shown += text) } })
  const compact = JSON.stringify({ type: 'system', subtype: 'compact_boundary' })
  const count = () => shown.split('Resume el contexto y sigue').length - 1
  const runTwoAgents = () => {
    for (const reader of [claudeReader(view), claudeReader(view)])
      for (const line of [compact, compact]) reader.line(line)
  }
  runTwoAgents()
  assert.equal(count(), 1)
  view.place({ at: 2, all: 2 })
  runTwoAgents()
  assert.equal(count(), 2)
})

/** What the grey line says after each event, as Claude Code prints them, one second apart. */
function follow(...events) {
  let time = 0
  const told = []
  const view = { doing: (text, since) => told.push(`${text} · ${(time - since) / 1000} s`) }
  const reader = claudeReader(view, () => time)
  for (const event of events) {
    time += 1000
    reader.line(JSON.stringify(event))
  }
  return told
}
// In pieces: the repo takes no path of a computer, not even an invented one.
const [DISK, HOME] = [['C', ''].join(':'), ['', 'home'].join('/')]
const START = { type: 'system', subtype: 'init', cwd: `${DISK}\\Dev\\ticket`, session_id: 'x' }
const begins = (id, [name, input]) => ({
  ...{ type: 'assistant', parent_tool_use_id: null, session_id: 'x' },
  message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] },
})
const ends = (id) => ({
  ...{ type: 'user', parent_tool_use_id: null, session_id: 'x' },
  message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] },
})
const says = (text) => ({
  ...{ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } },
})

test('between an action and the next it thinks, with its own time', () => {
  const description = 'Prueba que un commit de otra persona no se pierde'
  const told = follow(
    ...[START, says('Voy'), begins('a', ['Bash', { command: 'node x.mjs', description }])],
    ...[begins('b', ['Read', { file_path: `${DISK}\\Dev\\ticket\\a.ts` }]), ends('b'), ends('a')],
    says('Hecho'),
  )
  assert.deepEqual(told, [
    ...['piensa · 0 s', 'piensa · 1 s', `${description} · 0 s`],
    ...['lee a.ts · 0 s', `${description} · 2 s`, 'piensa · 0 s', 'piensa · 1 s'],
  ])
})

test('what a command is for is said with nothing private, and a search says its folder', () => {
  const said = (...use) => follow(START, begins('a', use))[1].replace(/ · 0 s$/, '')
  const run = (description, command = 'run-it --key abc') => said('Bash', { command, description })
  for (const path of [
    ...[
      `${DISK}\\Users\\ana\\a.ts`,
      `${DISK.toLowerCase()}/users/ana`,
      '/c/Users/ana/a.ts',
      '~/ana',
      `${HOME}/ana/x`,
    ],
    ...[`"${DISK}\\Program Files\\ana\\x"`, '\\\\server\\ana', 'file:///c/ana'],
  ])
    assert.equal(run(`Mira ${path} otra vez`), 'Mira otra vez', path)
  assert.equal(run(`Mira ${DISK}/users/ana maria/x otra vez`), 'Mira otra vez')
  for (const path of [`${DISK}/users/ana/x`, `${HOME}/ana/x`])
    assert.equal(run(`Mira la ruta:${path} otra vez`), 'Mira la ruta: otra vez', path)
  assert.equal(run('Abre https://example.com/a/b'), 'Abre https://example.com/a/b')
  assert.equal(
    run('Prueba scripts/go/go.mjs y/o el CI/CD'),
    'Prueba scripts/go/go.mjs y/o el CI/CD',
  )
  assert.equal(run(`Avisa a ${['ana', 'company.net'].join('@')}`), 'Avisa a ***')
  assert.equal(run('Lanza run-it --key abc'), 'ejecuta una orden')
  assert.equal(run(`${HOME}/ana/x`), 'ejecuta una orden')
  assert.equal(
    said('Grep', { pattern: 'x', path: `${DISK.toLowerCase()}/dev/ticket/scripts/go/` }),
    'busca en scripts/go',
  )
  assert.equal(said('Glob', { pattern: 'x', path: 'docs' }), 'busca en docs')
  for (const path of [
    `${DISK}\\Dev\\ticket`,
    `${DISK}\\Users\\ana`,
    `${HOME}/ana`,
    '../ana',
    '~/ana',
    '.',
  ])
    assert.equal(said('Grep', { pattern: 'x', path }), 'busca', path)
})

test('Claude at its limit waits until it opens again, and never pays for more', () => {
  const failed = { type: 'result', is_error: true, result: 'limit' }
  const waiting = read(limit({ status: 'rejected', resetsAt: 1000 }), failed)
  assert.deepEqual([waiting.limitUntil, waiting.fatal], [new Date(1_000_000), null])
  assert.match(read(limit({ isUsingOverage: true }), failed).fatal, /cobrar/)
  assert.match(read({ ...failed, result: 'Please run /login' }).fatal, /auth login/)
})
