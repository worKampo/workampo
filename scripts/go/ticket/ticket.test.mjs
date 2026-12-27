import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from '../go.console.mjs'
import { doTicket } from './ticket.mjs'
import { ciVerdict } from './ticket.pr.mjs'

const REQUIRED = ['check', 'check-pr', 'e2e', 'CodeQL', 'Analyze (actions)']
// `red`: the one that fails; with 'left', e2e is still running.
const checks = (red) =>
  REQUIRED.map((name) => ({
    ...{ id: 1, name, status: red === 'left' && name === 'e2e' ? 'in_progress' : 'completed' },
    conclusion: name === red ? 'failure' : 'success',
  }))
const deploy = (conclusion, more) => ({ id: 7, status: 'completed', conclusion, ...more })
const plan = 'It is simple.\n- [x] 1. Done\n'

/** GitHub, the folder and the agent in memory. `agent` gives, by task, what each run does. */
function world({ agent = {}, ci = [], deploys = [], comments = [], prErrors = [], ...more } = {}) {
  const { own, reviews = [], onCode = [] } = more
  const calls = []
  const store = new Map()
  let commits = own ? 1 : 0
  let saved = own
  const files = {
    read: (name) => store.get(name) ?? '',
    write: (name, text) => store.set(name, text),
    remove: (name) => store.delete(name),
  }
  const folder = {
    ...{ files: () => files, head: () => `sha${commits}`, isClean: () => true },
    ...{ ahead: () => commits, mergeMaster: () => true, updateMain() {} },
    clean: (number) => calls.push(`clean ${number}`),
    ...{ commitNothing: () => commits++, prErrors: () => prErrors.shift() },
    push: () => calls.push('push') && `sha${commits}`,
    checkout: (branch) => calls.push(`branch ${branch}`),
  }
  const opened = []
  const pr = { number: 50, title: 'feat: x', merged: false }
  // What GitHub is asked and is not here answers with nothing.
  const answers = {
    talk: async () => ({ own: saved && { id: 1, body: saved }, notes: [] }),
    saveComment: async ({ body }) => {
      saved = body
    },
    prd: async () => ({ number: 11, title: 'Equipo' }),
    openPrOf: async () => undefined,
    pr: async () => pr,
    openPr: async (text) => opened.push(text) && calls.push('open PR') && pr,
    ask: async (_, text) => calls.push(text),
    comments: async () => comments,
    reviews: async () => reviews,
    reviewComments: async () => onCode,
    checks: async () => checks(ci.shift()),
    jobLog: async () => 'it broke',
    merge: async ({ sha }) => calls.push(`merge ${sha}`) && { sha: 'merged' },
    deploys: async () => [{ head_sha: 'merged', ...(deploys.shift() ?? deploy('success')) }],
    retryDeploy: async () => calls.push('retry deploy') > 0,
    close: async (number) => calls.push(`close ${number}`),
  }
  const gh = new Proxy(answers, { get: (all, name) => all[name] ?? (async () => []) })
  const usual = {
    build: () => {
      store.set('plan.md', plan)
      store.set('pr.md', 'feat: x\n\nIt does x.')
      commits++
    },
    review: () => store.set('review.md', 'Sin fallos.\n'),
    fix: () => commits++,
    title: () => {},
  }
  const runAgent = async (prompt) => {
    const isFix = /Fix what is really wrong/.test(prompt)
    const task =
      (/You review/.test(prompt) && 'review') ||
      (/title of a PR/.test(prompt) && 'title') ||
      (isFix ? 'fix' : 'build')
    calls.push(task)
    const step = agent[task]?.shift() ?? usual[task]
    return { isOk: true, ...step({ store, usual: usual[task] }) }
  }
  let shown = ''
  const now = () => new Date(2026, 11, 26, 10, 2)
  const out = { write: (text) => (shown += text) }
  const run = () =>
    doTicket({
      ...{ gh, folder, runAgent, decisions: [], now, sleep: async () => {} },
      view: createConsole({ out, now }),
      ticket: { number: 412, title: 'Aceptar una invitación', body: 'What.', url: 'https://x/412' },
    })
  const did = (...names) => calls.filter((call) => names.some((name) => call.startsWith(name)))
  return { run, did, opened, store, comment: () => saved, shown: () => shown }
}

test('a ticket goes from its text to staging, and only then is it closed', async () => {
  const { run, did, comment } = world()
  const { outcome, interventions } = await run()
  assert.equal(outcome, 'done')
  assert.equal(interventions, 0)
  assert.deepEqual(did('branch', 'build', 'review', 'open', '@', 'merge', 'cl'), [
    'branch feature/412-aceptar-una-invitacion',
    ...[
      'build',
      'review',
      'open PR',
      '@coderabbitai review',
      'merge sha1',
      'close 412',
      'clean 412',
    ],
  ])
  assert.match(
    comment(),
    /### Plan\n\nIt is simple[\s\S]*10:02 ▶ Empieza[\s\S]*✓ Funciona en staging. Total: 0 h 0 min/,
  )
})

test('a PR is right before it is opened: the title is asked again once, then cut', async () => {
  const long = `Add ${'words '.repeat(20)}`
  const write =
    (text) =>
    ({ usual, store }) =>
      usual() ?? store.set('pr.md', `${text}\n\nCloses #412`)
  const good = world({ agent: { build: [write('Feat(ui): Add it.')] } })
  const asked = world({
    agent: { build: [write(long)], title: [({ store }) => store.set('pr.md', 'feat: short\n\nX')] },
  })
  const cut = world({ agent: { build: [write(long)] }, prErrors: ['FAIL Emails'] })
  await Promise.all([good.run(), asked.run(), cut.run()])
  assert.deepEqual(good.did('title', 'fix'), [])
  assert.deepEqual(good.opened[0].title, 'feat(ui): add it')
  assert.equal(good.opened[0].body, 'Refs: #412\n')
  assert.deepEqual([asked.did('title'), asked.opened[0].title], [['title'], 'feat: short'])
  assert.match(cut.opened[0].title, /^feat: add( words)+$/)
  assert.deepEqual(cut.did('title', 'fix', 'open'), ['title', 'fix', 'open PR'])
})

test('a red CI is fixed by the agent, and given up after some tries', async () => {
  const once = world({ ci: ['e2e'] })
  assert.equal((await once.run()).outcome, 'done')
  assert.deepEqual(once.did('fix', 'merge'), ['fix', 'merge sha2'])
  const always = world({ ci: Array(9).fill('e2e') })
  assert.equal((await always.run()).outcome, 'skipped')
  assert.deepEqual(always.did('merge', 'close'), [])
})

test('only the last run of a check counts, not the one it cancelled', () => {
  const again = (more) => ({ ...checks()[1], ...more })
  const old = again({ id: 1, conclusion: 'cancelled' })
  const [check, , ...others] = checks()
  const verdict = (last) => ciVerdict([check, old, last, ...others]).status
  assert.equal(verdict(again({ id: 2 })), 'green')
  assert.equal(verdict(again({ id: 2, status: 'queued', conclusion: null })), 'pending')
  assert.equal(verdict(again({ id: 2, conclusion: 'failure' })), 'red')
})

test('the console says each phase, and which checks of the CI are left', async () => {
  assert.deepEqual(ciVerdict([]).missing, ['check', 'check-pr', 'e2e', 'CodeQL', 'Analyze'])
  const limited = () => ({ isOk: false, limitUntil: new Date(2026, 11, 26, 11, 30) })
  const { run, shown } = world({
    ...{ agent: { build: [limited] }, ci: ['e2e', 'left'] },
    deploys: [deploy(null, { status: 'in_progress' })],
  })
  await run()
  assert.deepEqual(shown().match(/→ .*/g), [
    '→ Esperando al límite de la suscripción · sigo a las 11:30',
    ...['→ Construyendo', '→ Revisión', '→ Corrigiendo'],
    ...['→ Esperando a la CI · falta e2e', '→ Esperando a staging'],
  ])
})

test('the console says what the ticket is about before its plan and its diary', async () => {
  const about = 'Quien recibe una invitación la acepta.'
  const write = ({ store, usual }) => {
    store.set('about.md', about)
    usual()
  }
  const first = world({ agent: { build: [write] } })
  await first.run()
  const start = `
T#412 · Aceptar una invitación
PRD #11 Equipo · https://x/412

Construyendo · prepara la carpeta
De qué trata
${about}

Plan
It is simple.
[x] 1. Done

10:02 ▶ Empieza
`
  assert.ok(first.shown().startsWith(start), first.shown())
  assert.doesNotMatch(first.comment(), /Quien recibe/)
  const again = world({ own: first.comment() })
  again.store.set('about.md', about)
  await again.run()
  assert.match(again.shown(), /De qué trata\n.*\n\nPlan\n.*\n\[x\] 1. Done\n\n10:02 ▶ Se retoma/)
})

test('only a security finding asks for a second review', async () => {
  const found =
    (kind) =>
    ({ store }) =>
      void store.set('review.md', `- [${kind}] Something\n`)
  const bug = world({ agent: { review: [found('fallo')] } })
  const security = world({ agent: { review: [found('seguridad')] } })
  await Promise.all([bug.run(), security.run()])
  assert.deepEqual(bug.did('review', 'fix'), ['review', 'fix'])
  assert.deepEqual(security.did('review', 'fix'), ['review', 'fix', 'review'])
  // A review that is written in another way is looked at too.
  const other = ({ store }) => void store.set('review.md', '1. **[Seguridad]** Something\n')
  const odd = world({ agent: { review: [other] } })
  await odd.run()
  assert.deepEqual(odd.did('review', 'fix'), ['review', 'fix', 'review'])
})

test('■ stops the ticket, counts as an intervention, and the next run resumes it', async () => {
  const block = ({ store }) => void store.set('diary.md', '◆ DECISIÓN blue\n■ Falta una clave')
  const first = world({ agent: { build: [block] } })
  const stopped = await first.run()
  assert.deepEqual([stopped.outcome, stopped.why], ['skipped', 'Falta una clave'])
  assert.deepEqual(first.did('clean'), [])
  assert.deepEqual(stopped.decisions, ['◆ DECISIÓN blue'])
  const second = await world({ own: first.comment() }).run()
  assert.deepEqual([second.outcome, second.interventions], ['done', 1])
})

test('■ said with the plan does not leave the rest undone when the limit comes', async () => {
  const limited = ({ store }) => {
    store.set('diary.md', '■ Pon esto en lefthook.yml')
    return { isOk: false, limitUntil: new Date(2026, 11, 26, 11, 30) }
  }
  const { run, did } = world({ agent: { build: [limited] } })
  const { outcome, why } = await run()
  assert.deepEqual([outcome, why], ['skipped', 'Pon esto en lefthook.yml'])
  assert.deepEqual(did('build', 'review'), ['build', 'build'])
})

const sayBlocked =
  (result) =>
  ({ store }) => {
    store.set('plan.md', '- [ ] 1. Do it\n')
    store.set('diary.md', '■ Pon esto en lefthook.yml\n')
    return { isOk: false, ...result }
  }

test('■ said with the plan stops the ticket when it ends, however many times it is cut', async () => {
  const cut = () => {
    throw new Error('cut')
  }
  const limited = sayBlocked({ limitUntil: new Date(2026, 11, 26, 11, 30) })
  const first = world({ agent: { build: [limited, cut] } })
  await assert.rejects(first.run(), /cut/)
  const second = world({ own: first.comment(), agent: { build: [cut] } })
  await assert.rejects(second.run(), /cut/)
  const third = world({ own: second.comment() })
  assert.equal((await third.run()).why, 'Pon esto en lefthook.yml')
  assert.deepEqual(third.did('build', 'review', 'merge'), ['build'])
  assert.equal((await world({ own: third.comment() }).run()).outcome, 'done')
})

test('■ is not forgotten when something else stops the ticket, nor merged with its PR open', async () => {
  const first = world({ agent: { build: [sayBlocked({ fatal: 'Sin sesión' })] } })
  assert.equal((await first.run()).why, 'Sin sesión')
  const own = first.comment()
  assert.equal((await world({ own }).run()).why, 'Pon esto en lefthook.yml')
  const open = world({ own: own.replace('{', '{"pr":50,') })
  assert.equal((await open.run()).why, 'Pon esto en lefthook.yml')
  assert.deepEqual(open.did('build', 'merge', 'close'), [])
})

test('a ticket cut after its merge only waits for staging', async () => {
  const state = {
    status: 'en staging',
    branch: 'b',
    interventions: 0,
    pr: 50,
    merged: 'merged',
    since: 0,
  }
  const own = `<!-- pnpm-go ${JSON.stringify(state)} -->\n### Plan\n\n${plan}\n### Diario\n\n10:00 ▶ Empieza`
  const { run, did } = world({ own })
  assert.equal((await run()).interventions, 1)
  assert.deepEqual(did('branch', 'build', 'open', 'merge', 'close'), ['close 412'])
})

test('a failed deploy is tried again once, then fixed in another PR', async () => {
  const { run, did } = world({ deploys: [1, 2].map((n) => deploy('failure', { run_attempt: n })) })
  assert.equal((await run()).outcome, 'done')
  assert.deepEqual(did('retry', 'branch', 'open', 'close').slice(1), [
    ...['open PR', 'retry deploy', 'branch feature/412-arreglo-1', 'open PR', 'close 412'],
  ])
})

test('the limit of CodeRabbit, and only its own words, sends the review to Sourcery', async () => {
  const says = (login) => [{ user: { login }, body: 'Review limit reached' }]
  const real = world({ comments: says('coderabbitai[bot]') })
  const other = world({ comments: says('someone') })
  await Promise.all([real.run(), other.run()])
  assert.deepEqual(real.did('@'), ['@coderabbitai review', '@sourcery-ai review'])
  assert.deepEqual(other.did('@'), ['@coderabbitai review'])
})

const by = (login, body) => ({ user: { login: `${login}[bot]` }, body, path: 'a.ts', line: 1 })

test('the comments of an external review are said when they come and how they ended', async () => {
  const review = {
    reviews: [by('sourcery-ai', "Hey - I've found 2 issues")],
    onCode: [by('sourcery-ai', 'One'), by('sourcery-ai', 'Two')],
  }
  const dismiss = ({ store }) =>
    store.set(
      'dismissed.md',
      '- Uno → no era problema: ya se hace\n\n- Dos → no era problema: corre',
    )
  const none = world({ ...review, agent: { fix: [dismiss] } })
  await none.run()
  const lines = [
    '10:02 ! Sourcery deja 2 comentarios: los miro',
    '10:02 ✓ Comentarios de Sourcery mirados: nada que corregir',
    ...['· Uno → no era problema: ya se hace', '· Dos → no era problema: corre'],
  ]
  assert.ok(none.comment().includes(lines.join('  \n')), none.comment())
  assert.match(none.shown(), /nada que corregir\n {6}· Uno/)
  assert.deepEqual(none.did('@'), ['@coderabbitai review'])
  const correct = ({ store, usual }) => {
    store.set('diary.md', '✗ Fallaba → corregido\n')
    usual()
  }
  const one = world({ ...review, onCode: review.onCode.slice(1), agent: { fix: [correct] } })
  await one.run()
  assert.match(
    one.comment(),
    /! Sourcery deja 1 comentario: lo miro[^✓]*✗ Fallaba[^✓]*✓ Comentarios de Sourcery mirados: corregido/,
  )
})

test('a clean external review is one green line, and one that was not made says nothing', async () => {
  const clean = [
    { comments: [by('coderabbitai', 'No actionable comments were generated')] },
    { reviews: [by('sourcery-ai', "Hey - I've reviewed your changes and they look great!")] },
  ].map(world)
  const large = world({ reviews: [by('sourcery-ai', 'Sorry, it is too large to review')] })
  await Promise.all([...clean, large].map((w) => w.run()))
  const said = [...clean, large].map((w) => w.shown().match(/. (CodeRabbit|Sourcery).*/)?.[0])
  const end = 'ha revisado la PR: sin comentarios'
  assert.deepEqual(said, [`✓ CodeRabbit ${end}`, `✓ Sourcery ${end}`, undefined])
  assert.deepEqual(clean[1].did('fix'), [])
})

test('a warning in the summary of an external review is never taken for a clean one', async () => {
  const zero = '**Actionable comments posted: 0**'
  const great = "Hey - I've reviewed your changes and they look great!"
  const fold = (title, text) => `<details>\n<summary>${title}</summary>\n\n${text}\n</details>`
  const nitpick = fold('🧹 Nitpick comments (1)', fold('a.ts (1)', 'Rename it'))
  const summary = (login, body) => world({ reviews: [by(login, body)] })
  const warned = [
    summary('coderabbitai', `${zero}\n\n${nitpick}`),
    summary('coderabbitai', `${zero}\n\n> [!CAUTION]\n> Some are outside the diff`),
    summary('sourcery-ai', `${great}\n\n- The lock is never released`),
    summary('sourcery-ai', 'I found no issues in the tests, but the lock is never released.'),
    // Without the inner comment, what is around it would read as another one.
    summary('sourcery-ai', `${great}\n\n<!<!-- x -->-- The lock is never released -->`),
    world({ comments: [by('coderabbitai', `No actionable comments were generated\n${nitpick}`)] }),
  ]
  const info = fold('Review info', fold('Files selected (1)', '* `a.ts`'))
  const clean = [
    summary('coderabbitai', `${zero}\n\n${info}\n<!-- made by it -->`),
    summary('sourcery-ai', `${great}\n\n***\n\n${fold('Share', '- [X](x)')}\n<sub>Help me</sub>`),
  ]
  await Promise.all([...warned, ...clean].map((w) => w.run()))
  for (const w of warned) {
    assert.match(w.comment(), /! (CodeRabbit|Sourcery) deja comentarios: los miro/)
    assert.deepEqual(w.did('fix'), ['fix'])
    assert.match(w.store.get('external.md'), /Rename it|outside the diff|never released/)
  }
  for (const w of clean) {
    assert.match(w.comment(), /✓ (CodeRabbit|Sourcery) ha revisado la PR: sin comentarios/)
    assert.deepEqual(w.did('fix'), [])
  }
})

test('a resumed ticket says its phase from the start, wherever it was cut', async () => {
  const resumed = async (more, steps = plan) => {
    const state = { status: 'parado', branch: 'b', interventions: 0, since: 0, ...more }
    const own = `<!-- pnpm-go ${JSON.stringify(state)} -->\n### Plan\n\n${steps}\n### Diario\n\n10:00 ▶ Empieza`
    const { run, shown } = world({ own })
    await run()
    return shown().match(/(.*) · prepara la carpeta/)?.[1]
  }
  assert.equal(await resumed({}, '- [ ] 1. Do it\n'), 'Construyendo')
  assert.equal(await resumed({}), 'Revisión')
  assert.equal(await resumed({ pr: 50 }), 'Esperando a la CI')
  assert.equal(await resumed({ pr: 50, merged: 'merged' }), 'Esperando a staging')
})

test('a secret or an email never reaches the public comment', async () => {
  const leak = ({ store, usual }) => {
    store.set('diary.md', `✓ Avisa a ${['someone', 'company.net'].join('@')}\n`)
    usual()
  }
  const { run, comment } = world({ agent: { build: [leak] } })
  await run()
  assert.match(comment(), /Avisa a \*\*\*/)
})
