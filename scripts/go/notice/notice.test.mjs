import assert from 'node:assert/strict'
import { test } from 'node:test'
import { plan, world } from '../ticket/ticket.test-support.mjs'
import { parseTry } from './notice.mjs'

const block = ({ store }) => void store.set('diary.md', '■ Falta la clave de Brevo\n')

test('a ticket that works in staging tells the person what to try, in a new comment, and goes on', async () => {
  const { run, did, notices } = world()
  assert.equal((await run()).outcome, 'done')
  assert.equal(notices.length, 1)
  // Without an id it is a new comment, not an edited one.
  assert.equal(notices[0].id, undefined)
  assert.match(
    notices[0].body,
    /-->\n@the-person [\s\S]*https:\/\/stg\.example\/team\n\nYa se puede aceptar\.\n\n- Mira el equipo[\s\S]*#9/,
  )
  assert.deepEqual(did('merge', 'notice', 'close'), ['merge sha1', 'notice', 'close 412'])
})

test('without a screen it says so, and a ticket from before try.md tells what is known', async () => {
  const none = ({ store, usual }) => {
    usual()
    store.set('try.md', 'Sin pantalla que probar: es del flujo.\n- Lanza una cola')
  }
  const inner = world({ agent: { build: [none] } })
  await inner.run()
  assert.match(inner.notices[0].body, /staging\.\*\*\n\nSin pantalla que probar[^h]*\n- Lanza/)

  const state = { status: 'en CI', branch: 'b', interventions: 0, pr: 50, since: 0 }
  const own = `<!-- pnpm-go ${JSON.stringify(state)} -->\n### Plan\n\n${plan}\n### Diario\n\n10:00 ◆ DECISIÓN blue`
  const old = world({ own })
  old.store.set('about.md', 'Se acepta una invitación.')
  await old.run()
  assert.match(old.notices[0].body, /No hay una pantalla[\s\S]*Se acepta[\s\S]*- ◆ DECISIÓN blue/)
})

test('a ticket that stops says why, and is not told again until it stops for something else', async () => {
  const first = world({ agent: { build: [block] } })
  assert.equal((await first.run()).outcome, 'skipped')
  assert.equal(first.notices.length, 1)
  assert.match(
    first.notices[0].body,
    /@the-person [\s\S]*se ha parado[\s\S]*Falta la clave de Brevo/,
  )

  const again = world({ ...first, own: first.comment(), agent: { build: [block] } })
  assert.equal((await again.run()).outcome, 'skipped')
  assert.equal(again.notices.length, 1)
  // The agent is told what it said, to say the same if it is still missing.
  assert.match(again.prompts[0], /word for word[\s\S]*■ Falta la clave de Brevo/)

  const other = world({ ...again, own: again.comment(), repoErrors: Array(9).fill('x') })
  assert.equal((await other.run()).outcome, 'skipped')
  assert.equal(other.notices.length, 2)
  assert.match(other.notices[1].body, /normas del repo/)
})

const missing =
  (...lines) =>
  ({ store }) =>
    void store.set('diary.md', lines.map((line) => `■ ${line}\n`).join(''))

test('what is missing is told also when its words are those of a network failure', async () => {
  const { run, notices } = world({ agent: { build: [missing('Falta el token de Brevo')] } })
  assert.equal((await run()).why, 'Falta el token de Brevo')
  assert.match(notices[0].body, /Falta el token de Brevo/)
})

test('all that is missing is told and reminded, and told again only if it changes', async () => {
  const first = world({ agent: { build: [missing('Falta la clave', 'Falta la cuenta')] } })
  assert.equal((await first.run()).why, 'Falta la clave · Falta la cuenta')
  assert.match(first.notices[0].body, /Falta la clave · Falta la cuenta/)

  const build = [missing('Falta la cuenta', 'Falta la clave')]
  const again = world({ ...first, own: first.comment(), agent: { build } })
  await again.run()
  assert.match(again.prompts[0], /■ Falta la clave\n■ Falta la cuenta/)
  assert.equal(again.notices.length, 1)

  const less = { build: [missing('Falta la cuenta')] }
  const other = world({ ...again, own: again.comment(), agent: less })
  await other.run()
  assert.equal(other.notices.length, 2)
  assert.doesNotMatch(other.notices[1].body, /Falta la clave/)
})

test('what breaks the queue is told too, unless it is that GitHub does not answer', async () => {
  const fails = (message) => () => {
    throw new Error(message)
  }
  const broken = world({ agent: { build: [fails('it broke')] } })
  await assert.rejects(broken.run(), /it broke/)
  // Its text may name a folder of the person: only the console and error.log have it.
  assert.match(broken.notices[0].body, /Un fallo inesperado: .*error\.log/)
  assert.doesNotMatch(broken.notices[0].body, /it broke/)
  assert.match(broken.store.get('error.log'), /it broke/)
  const offline = world({ agent: { build: [fails('fetch failed')] } })
  await assert.rejects(offline.run())
  assert.equal(offline.notices.length, 0)
})

test('a notice that fails stops nothing', async () => {
  const lastNotice = async () => {
    throw new Error('no')
  }
  const { run, shown } = world({ github: { lastNotice } })
  assert.equal((await run()).outcome, 'done')
  assert.match(shown(), /! No he podido avisar en el ticket: no/)
})

test('a notice mentions nobody else, shows no email and links only to staging', async () => {
  const leak = ({ store, usual }) => {
    usual()
    store.set('try.md', `/team\n- Escribe a @someone y a ${['a', 'company.net'].join('@')}`)
  }
  const { run, notices } = world({ agent: { build: [leak] } })
  await run()
  assert.deepEqual(notices[0].body.match(/@[\w-]+/g), ['@the-person'])
  assert.match(notices[0].body, /\*\*\*/)
  for (const other of ['//other.example/x', '/\\other.example/x', '/\\'])
    assert.equal(parseTry(`${other}\nText`).path, null)
  const read = { path: '/team?tab=1', text: 'Text', isClear: true }
  assert.deepEqual(parseTry('`/team?tab=1`\n\nText'), read)
})

test('the address of a company, or with a gap, is not linked', () => {
  for (const first of ['/c/<empresa>/team', '/c/tu-empresa/team', '/c/$slug', '/c', '/help/{page}'])
    assert.deepEqual(parseTry(first), { path: null, text: first, isClear: false })
  assert.equal(parseTry('/companies').path, '/companies')
})

test('that there is no screen is clear only with its reason', () => {
  for (const first of ['Sin pantalla que probar', '«Sin pantalla que probar».'])
    assert.equal(parseTry(`${first}\n- Lanza una cola`).isClear, false)
  for (const first of [
    'Sin pantalla que probar: es del flujo',
    '**Sin pantalla que probar** (API)',
  ])
    assert.equal(parseTry(first).isClear, true)
})

test('a first line that is neither an address nor says there is no screen goes back to the agent', async () => {
  const unclear = ({ store, usual }) => {
    usual()
    store.set('try.md', '/companies: la lista\n- Mira la lista')
  }
  const { run, prompts, notices } = world({ agent: { build: [unclear] } })
  assert.equal((await run()).outcome, 'done')
  assert.match(prompts[1], /not finished: the first line of try\.md/)
  assert.match(notices[0].body, /https:\/\/stg\.example\/team/)
})
