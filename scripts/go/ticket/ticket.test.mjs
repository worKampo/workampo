import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ciVerdict, failureLog } from './ticket.pr.mjs'
import { checks, deploy, plan, says, world } from './ticket.test-support.mjs'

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

test('a check made of parts is red for its red parts, and waited for until it ends itself', () => {
  const part = (name, conclusion) => ({ id: 1, name, status: 'completed', conclusion })
  const parts = [part('e2e (web-1-of-5)', 'success'), part('e2e (web-2-of-5)', 'failure')]
  const names = (all) => ciVerdict(all).failed.map((check) => check.name)
  assert.deepEqual(names([...checks('e2e'), ...parts]), ['e2e (web-2-of-5)'])
  assert.equal(ciVerdict([...checks('left'), ...parts]).status, 'pending')
  // One that hangs is cut by GitHub, and ends as cancelled.
  const cut = part('e2e (api-1-of-2)', 'cancelled')
  assert.deepEqual(names([...checks('e2e'), ...parts, cut]), ['e2e (web-2-of-5)', cut.name])
  assert.deepEqual(names([...checks('e2e'), part('e2e (parts)', 'skipped')]), ['e2e'])
})

test('a red part of an earlier run of the same commit is not what failed now', () => {
  const at = (minute) => `2026-12-27T10:${minute}:00Z`
  // The minute it starts is its id too: a later run has a higher one.
  const ran = (check, [start, end]) => ({
    ...{ ...check, id: start, status: 'completed' },
    ...{ started_at: at(start), completed_at: at(end) },
  })
  const names = (...parts) => ciVerdict([...checks('e2e'), ...parts]).failed.map((c) => c.name)
  const plan = ran({ name: 'e2e (plan)', conclusion: 'success' }, [10, 11])
  const part = ran({ name: 'e2e (web-2-of-5)', conclusion: 'failure' }, [12, 16])
  assert.deepEqual(names(plan, part), [part.name])
  const redPlan = ran({ ...plan, conclusion: 'failure' }, [20, 21])
  assert.deepEqual(names(plan, part, redPlan), [plan.name])
  // Only the red parts run again: the plan is still the first one.
  assert.deepEqual(names(plan, part, ran(part, [20, 24])), [part.name])
})

test('the log of a red check says how it ended, also when it was cut before it had one', async () => {
  const failed = [{ id: 1, name: 'e2e (api-1-of-2)', conclusion: 'cancelled' }]
  const log = (jobLog) => failureLog({ gh: { jobLog }, failed })
  const fails = (status) => async () => {
    throw Object.assign(new Error('GitHub'), { status })
  }
  assert.equal(await log(async () => 'it hung'), '## e2e (api-1-of-2) (cancelled)\n\nit hung')
  assert.match(await log(fails(404)), /\(cancelled\)\n\nThere is no log/)
  await assert.rejects(log(fails(500)))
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
    ...['→ Preparando', '→ Construyendo', '→ Preparando la entrega'],
    ...['→ Revisando', '→ Abriendo la PR', '→ Corrigiendo'],
    ...['→ Esperando los tests · falta e2e', '→ Desplegando en staging'],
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
  const start = `#412 Aceptar una invitación
10:02 ▶ Empieza
Preparando · prepara la carpeta
Preparando → Construyendo

De qué trata
${about}

Plan
It is simple.

Construcción
[✓] 1. Done
Entrega
[ ] 2. Revisión interna
[ ] 3. PR: tests y comentarios, hasta fusionarla
[ ] 4. Comprobar que funciona en staging

10:02 ✓ Paso 1 terminado

10:02 ✓ Código terminado (0 s) · empieza la entrega
`
  assert.ok(first.shown().startsWith(start), first.shown())
  assert.doesNotMatch(first.comment(), /Quien recibe/)
  const again = world({ own: first.comment() })
  again.store.set('about.md', about)
  await again.run()
  assert.match(again.shown(), /De qué trata\n.*\n\nPlan\n.*\n\nConstrucción\n\[✓\] 1. Done\n/)
  assert.match(again.comment(), /10:02 ▶ Se retoma: 4 de 4 pasos/)
})

test('each ticket of a queue says its place, with the name of a whole PRD, and one alone does not', async () => {
  const first = async (place) => {
    const { run, shown } = world({ place })
    await run()
    return shown().split('\n').slice(0, 2)
  }
  const title = '#412 Aceptar una invitación'
  const [at, all] = [2, 4]
  assert.deepEqual(await first({ at, all }), ['Ticket 2 de 4 ────────────', title])
  const prd = await first({ at, all, isPrd: true })
  assert.deepEqual(prd, ['Ticket 2 de 4 · Equipo ────────────', title])
  assert.deepEqual(await first({ at: 1, all: 1, isPrd: true }), [title, '10:02 ▶ Empieza'])
})

test('until there is a plan the comment says that it is being prepared, and then built', async () => {
  const said = []
  const saveComment = async ({ body }) => {
    said.push(body.match(/\*\*Estado:\*\* (\S+)/)?.[1])
    return 1
  }
  await world({ github: { saveComment } }).run()
  assert.deepEqual(said.slice(0, 2), ['preparando', 'construyendo'])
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

test('a ticket the deploy already closed ends as the others, with the time until it closed', async () => {
  const since = new Date(2026, 11, 26, 7, 2)
  const state = { status: 'en CI', branch: 'b', interventions: 0, pr: 50, merged: 'merged', since }
  const own = `<!-- pnpm-go ${JSON.stringify(state)} -->\n### Plan\n\n${plan}\n### Diario\n\n07:02 ▶ Empieza`
  const ticket = { state: 'closed', closedAt: new Date(2026, 11, 26, 8, 32).toISOString() }
  // Its own deploy, then a newer one that fails; and one too old to be in the list.
  const newer = async () => [deploy('failure', { head_sha: 'x' }), deploy('success', { head_sha })]
  const head_sha = 'merged'
  const pr = async () => ({ merged_at: '2026-12-26T07:00:00Z' })
  const old = async () => [deploy('failure', { head_sha: 'x', created_at: '2026-12-26T09:00:00Z' })]
  for (const deploys of [newer, old]) {
    let isMainUpdated = false
    const folder = { updateMain: () => (isMainUpdated = true) }
    const { run, did, comment } = world({ own, ticket, folder, github: { deploys, pr } })
    assert.equal((await run()).outcome, 'done')
    assert.match(comment(), /\*\*Estado:\*\* hecho[\s\S]*✓ Funciona en staging. Total: 1 h 30 min/)
    assert.deepEqual(did('branch', 'build', 'fix', 'retry', 'clean'), ['clean 412'])
    assert.equal(isMainUpdated, true)
  }
})

test('a ticket that a person closed before its deploy started still waits for it', async () => {
  const state = { status: 'en staging', branch: 'b', interventions: 0, pr: 50, merged: 'merged' }
  const own = `<!-- pnpm-go ${JSON.stringify({ ...state, since: 0 })} -->\n### Plan\n\n${plan}\n### Diario\n\n10:00 ▶ Empieza`
  const before = deploy('success', { head_sha: 'x', created_at: '2026-12-26T06:00:00Z' })
  const lists = [[before], [deploy('success', { head_sha: 'merged' }), before]]
  const github = {
    pr: async () => ({ merged_at: '2026-12-26T07:00:00Z' }),
    deploys: async () => lists.shift(),
  }
  const ticket = { state: 'closed', closedAt: '2026-12-26T07:01:00Z' }
  const { run, notices } = world({ own, ticket, github })
  assert.equal((await run()).outcome, 'done')
  assert.equal(lists.length, 0)
  assert.equal(notices.length, 1)
})

test('a failed deploy is tried again once, then fixed in another PR', async () => {
  const { run, did } = world({ deploys: [1, 2].map((n) => deploy('failure', { run_attempt: n })) })
  assert.equal((await run()).outcome, 'done')
  assert.deepEqual(did('retry', 'branch', 'open', 'close').slice(1), [
    ...['open PR', 'retry deploy', 'branch feature/412-arreglo-1', 'open PR', 'close 412'],
  ])
})

test('the limit of CodeRabbit, and only its own words, sends the review to Sourcery', async () => {
  const limit = (login) => ({ user: { login }, body: 'Review limit reached' })
  const real = world({ comments: [limit('coderabbitai[bot]')] })
  const other = world({
    comments: [limit('someone'), says('coderabbitai', { body: 'On it', at: 0 })],
  })
  await Promise.all([real.run(), other.run()])
  assert.deepEqual(real.did('@'), ['@coderabbitai review', '@sourcery-ai review'])
  assert.deepEqual(other.did('@'), ['@coderabbitai review'])
})

test('a clean external review is one green line, and one that was not made is not taken for it', async () => {
  const clean = [
    { comments: [says('coderabbitai', 'No actionable comments were generated')] },
    { reviews: [says('sourcery-ai', "Hey - I've reviewed your changes and they look great!")] },
  ].map(world)
  const large = world({ reviews: [says('sourcery-ai', 'Sorry, it is too large to review')] })
  await Promise.all([...clean, large].map((w) => w.run()))
  const said = [...clean, large].map((w) => w.shown().match(/✓ (CodeRabbit|Sourcery).*/)?.[0])
  const end = 'ha revisado la PR: sin comentarios'
  assert.deepEqual(said, [`✓ CodeRabbit ${end}`, `✓ Sourcery ${end}`, undefined])
  assert.deepEqual(clean[1].did('fix'), [])
})

test('a warning in the summary of an external review is never taken for a clean one', async () => {
  const zero = '**Actionable comments posted: 0**'
  const great = "Hey - I've reviewed your changes and they look great!"
  const fold = (title, text) => `<details>\n<summary>${title}</summary>\n\n${text}\n</details>`
  const nitpick = fold('🧹 Nitpick comments (1)', fold('a.ts (1)', 'Rename it'))
  const summary = (login, body) => world({ reviews: [says(login, body)] })
  const warned = [
    summary('coderabbitai', `${zero}\n\n${nitpick}`),
    summary('coderabbitai', `${zero}\n\n> [!CAUTION]\n> Some are outside the diff`),
    summary('sourcery-ai', `${great}\n\n- The lock is never released`),
    summary('sourcery-ai', 'I found no issues in the tests, but the lock is never released.'),
    // Without the inner comment, what is around it would read as another one.
    summary('sourcery-ai', `${great}\n\n<!<!-- x -->-- The lock is never released -->`),
    world({
      comments: [says('coderabbitai', `No actionable comments were generated\n${nitpick}`)],
    }),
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
  assert.equal(await resumed({}, 'No steps yet\n'), 'Preparando')
  assert.equal(await resumed({}, '- [ ] 1. Do it\n'), 'Construyendo')
  assert.equal(await resumed({}), 'Preparando la entrega')
  assert.equal(await resumed({ isBuilt: true }), 'Revisando')
  assert.equal(await resumed({ pr: 50 }), 'Esperando los tests')
  assert.equal(await resumed({ pr: 50, merged: 'merged' }), 'Desplegando en staging')
})

test('a step without its commit leaves the ticket unfinished, whatever its mark says', async () => {
  const marked = ({ store, usual }) => {
    usual()
    store.set('plan.md', `${plan}- [x] 2. Not in any commit\n`)
  }
  const cut = () => {
    throw new Error('cut')
  }
  const first = world({ agent: { build: [marked, cut] } })
  await assert.rejects(first.run(), /cut/)
  assert.deepEqual(first.did('build', 'review'), ['build', 'build'])
  const second = world({ own: first.comment() })
  await second.run()
  assert.match(second.comment(), /▶ Se retoma: 1 de 5 pasos/)
  assert.deepEqual(second.did('build'), ['build'])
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
