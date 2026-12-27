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

test('a comment the agent says nothing of is told, and the summary is not counted as one', async () => {
  const summary = 'resumen descartado: pide otro nombre → es el del glosario'
  const unsaid = reviewed({ ids: [11], lines: [summary] })
  const both = reviewed({ ids: [12], lines: [DISMISSED, summary] })
  await Promise.all([unsaid.run(), both.run()])
  const nothing = /mirados: nada que corregir\. Queda 1 sin responder {2}\n· pide otro nombre/
  assert.match(unsaid.comment(), nothing)
  assert.match(both.comment(), /mirados: 1 descartado {2}\n· pide avisar.*\n· pide otro nombre/)
})

const FIXED_REPLY = 'reply 11 Corregido en `1b69b8e2`: ahora se dice también la hora.'
const DISMISSED_REPLY = 'reply 12 No se cambia: el ticket lo pide así.'
const fails = async () => {
  throw new Error('GitHub POST: 422')
}

test('each thread is answered once its fix is pushed, and closed, whoever reviews', async () => {
  for (const login of ['coderabbitai', 'sourcery-ai']) {
    const w = reviewed({ login, ids: [11, 12], lines: [FIXED, DISMISSED], isFixed: true })
    await w.run()
    assert.deepEqual(w.did('fix', 'push', 'reply', 'resolve', 'merge').slice(-7), [
      ...['fix', 'push', FIXED_REPLY, DISMISSED_REPLY, 'resolve t11', 'resolve t12', 'merge sha2'],
    ])
    assert.deepEqual(w.did('@'), ['@coderabbitai review'])
    assert.doesNotMatch(w.comment(), /sin responder|◆/)
  }
})

test('with nothing to fix each thread says why, and there is no new commit', async () => {
  const w = reviewed({ ids: [12], lines: [DISMISSED] })
  await w.run()
  assert.deepEqual(w.did('reply', 'resolve', 'merge'), [
    ...[DISMISSED_REPLY, 'resolve t12', 'merge sha1'],
  ])
})

test('a comment without its line, or with a commit that is not of the PR, stays open', async () => {
  const lines = ['11 corregido 0000000: ya no falla', DISMISSED]
  const w = reviewed({ ids: [11, 12, 13], lines, isFixed: true })
  await w.run()
  assert.deepEqual(w.did('reply', 'resolve'), [DISMISSED_REPLY, 'resolve t12'])
  // Told once: not as fixed too.
  assert.match(w.comment(), /mirados: 1 descartado\. Quedan 2 sin responder/)
})

test('when the push has to wait, nothing is answered until the fix is on the PR', async () => {
  let isWaiting = false
  let head = 'sha1'
  const waited = []
  const fix = ({ store, usual }) => {
    usual()
    store.set('answers.md', FIXED)
    head = 'sha2'
    isWaiting = true
  }
  // Bringing master in is what lets it be pushed.
  const mergeMaster = () => {
    isWaiting = false
    return true
  }
  const w = reviewed({
    ...{ ids: [11], agent: { fix: [fix] }, ci: ['left'] },
    folder: { mergeMaster, push: () => (isWaiting ? null : head) },
    github: { reply: async () => waited.push(isWaiting) },
  })
  await w.run()
  assert.deepEqual(waited, [false])
  assert.deepEqual(w.did('fix', 'resolve', 'merge'), ['fix', 'resolve t11', 'merge sha2'])
  assert.match(w.comment(), /mirados: 1 corregido y subido/)
})

test('what a reviewer says back to an answer is not read, counted nor answered', async () => {
  const back = by('coderabbitai', { id: 99, in_reply_to_id: 12, body: 'Thanks, noted' })
  const w = reviewed({
    ...{ ids: [12], lines: [DISMISSED] },
    onCode: [...onCode('coderabbitai', 12), back],
  })
  await w.run()
  assert.match(w.comment(), /deja 1 comentario: lo miro/)
  assert.doesNotMatch(w.store.get('external.md'), /99|Thanks/)
  assert.deepEqual(w.did('reply', 'resolve'), [DISMISSED_REPLY, 'resolve t12'])
  assert.deepEqual(w.did('@'), ['@coderabbitai review'])
  assert.doesNotMatch(w.comment(), /sin responder/)
})

test('an answer mentions nobody and says nothing that cannot be public', async () => {
  const email = ['someone', 'company.net'].join('@')
  const w = reviewed({ ids: [12], lines: [`12 descartado: x → @coderabbitai avisa a ${email}`] })
  await w.run()
  assert.deepEqual(w.did('reply'), ['reply 12 No se cambia: coderabbitai avisa a ***.'])
})

test('cut while it answered, it goes on with the threads that are left, with no other agent', async () => {
  const lines = [FIXED, DISMISSED]
  const first = reviewed({ ids: [11, 12], lines, isFixed: true })
  await first.run()
  // As it was saved before the first answer.
  const own = first
    .comment()
    .replace('"external":"CodeRabbit",', '')
    .replace(',"merged":"merged"', '')
    .replace(/\n[^\n]*Comentarios de CodeRabbit[\s\S]*/, '')
  const threads = async () => [
    { id: 't11', isResolved: true, comment: 11 },
    { id: 't12', isResolved: false, comment: 12 },
  ]
  const again = reviewed({
    ids: [11, 12],
    lines,
    own,
    github: { answered: async () => [11], threads },
  })
  again.store.set('answers.md', lines.join('\n'))
  await again.run()
  assert.deepEqual(again.did('fix', 'reply', 'resolve'), [DISMISSED_REPLY, 'resolve t12'])
  assert.match(again.comment(), /1 corregido y subido, 1 descartado/)
})

test('GitHub refusing an answer, or to close a thread, never stops the PR', async () => {
  const run = async (github) => {
    const w = reviewed({ ids: [12], lines: [DISMISSED], github })
    assert.equal((await w.run()).outcome, 'done')
    return w
  }
  const refused = await run({ reply: fails })
  assert.match(refused.shown(), /! GitHub no acepta una respuesta a los comentarios/)
  assert.deepEqual(refused.did('resolve'), [])
  const open = await run({ resolveThread: fails })
  assert.match(open.comment(), /◆ No se ha podido cerrar un hilo ya respondido/)
  // Without knowing what was answered before, an answer could be said twice.
  const blind = await run({ answered: fails })
  assert.match(blind.shown(), /! GitHub no acepta una respuesta/)
  assert.deepEqual(blind.did('reply'), [])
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
