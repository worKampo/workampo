import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doTicket } from './ticket.mjs'
import { ciVerdict } from './ticket.pr.mjs'

const REQUIRED = ['check', 'check-pr', 'e2e', 'CodeQL', 'Analyze (actions)']
const checks = (red) =>
  REQUIRED.map((name) => ({
    ...{ id: 1, name, status: 'completed' },
    conclusion: name === red ? 'failure' : 'success',
  }))
const deploy = (conclusion, more) => ({ id: 7, status: 'completed', conclusion, ...more })
const plan = 'It is simple.\n- [x] 1. Done\n'

/** GitHub, the folder and the agent in memory. `agent` gives, by task, what each run does. */
function world({ agent = {}, ci = [], deploys = [], comments = [], prErrors = [], own } = {}) {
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
    push: () => calls.push('push'),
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
    openPrOf: async () => undefined,
    pr: async () => pr,
    openPr: async (text) => opened.push(text) && calls.push('open PR') && pr,
    ask: async (_, text) => calls.push(text),
    comments: async () => comments,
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
  const run = () =>
    doTicket({
      ...{ gh, folder, runAgent, decisions: [], log() {}, sleep: async () => {} },
      ticket: { number: 412, title: 'Aceptar una invitación', body: 'What.' },
      now: () => new Date(2026, 11, 26, 10, 2),
    })
  const did = (...names) => calls.filter((call) => names.some((name) => call.startsWith(name)))
  return { run, did, opened, comment: () => saved }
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

test('a secret or an email never reaches the public comment', async () => {
  const leak = ({ store, usual }) => {
    store.set('diary.md', `✓ Avisa a ${['someone', 'company.net'].join('@')}\n`)
    usual()
  }
  const { run, comment } = world({ agent: { build: [leak] } })
  await run()
  assert.match(comment(), /Avisa a \*\*\*/)
})
