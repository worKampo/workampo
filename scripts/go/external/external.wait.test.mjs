import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deploy, says, world } from '../ticket/ticket.test-support.mjs'

const RABBIT = 'coderabbitai'
const SOURCERY = 'sourcery-ai'
const sign = (login, at) => says(login, { body: 'Review triggered.', at })
const clean = (login, at) => says(login, { body: 'Actionable comments posted: 0', at })
const ASKED = ['@coderabbitai review', '@sourcery-ai review']
/** The line of the merge, with its time, and the one before it. */
const end = (w) =>
  w
    .comment()
    .replaceAll('  \n', '\n')
    .match(/.*\n.*CI en verde, fusionada/)[0]
const run = async (options) => {
  const w = world(options)
  assert.equal((await w.run()).outcome, 'done')
  return w
}

test('a green PR waits for the review, attends it and then waits only for the tests', async () => {
  const fix = ({ store, usual }) => {
    usual()
    store.set('answers.md', '11 corregido 1b69b8e2: ya avisa\n12 descartado: a → b')
  }
  const w = await run({
    ...{ ci: ['left', 'left'], comments: [sign(RABBIT, 0)], agent: { fix: [fix] } },
    reviews: [says(RABBIT, { body: 'Look', at: 4 })],
    onCode: [11, 12].map((id) => says(RABBIT, { body: 'Look', at: 4, id })),
  })
  const did = w.did('fix', 'reply', 'merge').map((call) => call.slice(0, 10))
  assert.deepEqual(did, ['fix', 'reply 11 C', 'reply 12 N', 'merge sha2'])
  assert.match(end(w), /10:06 ✓ CI en verde/)
  assert.doesNotMatch(w.comment(), /Sin revisión externa/)
  assert.match(w.shown(), /Esperando los tests · falta e2e/)
  assert.match(w.shown(), /→ Esperando la revisión de CodeRabbit/)
})

test('a review with no comments ends the wait', async () => {
  const w = await run({ comments: [sign(RABBIT, 0)], reviews: [clean(RABBIT, 5)] })
  assert.match(end(w), /CodeRabbit ha revisado la PR: sin comentarios\n10:07 ✓/)
})

test('after 15 minutes it is merged, and it says that nobody reviewed it', async () => {
  const w = await run({ comments: [sign(RABBIT, 0)] })
  const line = '! Sin revisión externa: CodeRabbit no ha contestado en 15 minutos'
  assert.equal(end(w), `10:17 ${line}\n10:17 ✓ CI en verde, fusionada`)
  assert.ok(w.shown().includes(line))
  assert.deepEqual(w.did('@'), ASKED.slice(0, 1))
  assert.match(w.comment(), /"interventions":0/)
})

test('the minutes of the tests count, and a late review is read while they run', async () => {
  const comments = [sign(RABBIT, 0)]
  const slow = () => Array(17).fill('left')
  const w = await run({ ci: slow(), comments })
  assert.match(end(w), /10:19 ! Sin revisión externa.*15 minutos\n10:19 ✓/)
  const late = await run({ ci: slow(), comments, reviews: [clean(RABBIT, 16)] })
  assert.match(end(late), /CodeRabbit ha revisado la PR: sin comentarios\n10:19 ✓/)
})

test('at the limit of CodeRabbit, the 15 minutes of Sourcery count from its own request', async () => {
  const limit = says(RABBIT, { body: '> ## Review limit reached', at: 2 })
  const w = await run({ comments: [sign(RABBIT, 0), limit, sign(SOURCERY, 2)] })
  assert.deepEqual(w.did('@'), ASKED)
  const why = /10:19 ! .*: CodeRabbit no podía revisarla y Sourcery no ha contestado en 15 minutos/
  assert.match(end(w), why)
  assert.match(w.shown(), /→ Esperando la revisión de Sourcery/)
})

test('a reviewer that says it cannot review the PR is not waited for', async () => {
  const many = says(RABBIT, { body: '> ## Review skipped\n>\n> Too many files!', at: 0 })
  const large =
    'Sorry @x, your pull request is larger than the review limit of 150,000 diff characters'
  const w = await run({ comments: [many], reviews: [says(SOURCERY, { body: large, at: 0 })] })
  assert.match(end(w), /10:03 ! Sin revisión externa: ninguno de los dos podía revisarla/)
  assert.deepEqual(w.did('@'), ASKED)
})

test('a reviewer that says it is unable to review has not reviewed', async () => {
  const body =
    'Sorry @x, we are unable to review this pull request\n\nThe GitHub API does not allow us to fetch diffs exceeding 20000 lines'
  const w = await run({ comments: [], reviews: [says(SOURCERY, { body, at: 3 })] })
  assert.match(end(w), /: CodeRabbit no ha empezado y Sourcery no podía revisarla/)
  assert.deepEqual(w.did('fix'), [])
})

test('a review that speaks of limits is still a review', async () => {
  const body = 'The answer to «rate limit exceeded» is too large to review by hand'
  const w = await run({ reviews: [says(SOURCERY, { body, at: 0 })] })
  assert.match(w.comment(), /Sourcery deja comentarios/)
})

test('with no sign of CodeRabbit in 3 minutes, Sourcery is asked', async () => {
  // What it said before it was asked, or what others say, is no sign.
  const comments = [sign(RABBIT, -1), sign('someone', 1)]
  const w = await run({ comments, reviews: [clean(SOURCERY, 6)] })
  assert.deepEqual(w.did('@'), ASKED)
  assert.match(end(w), /Sourcery ha revisado la PR: sin comentarios\n10:08 ✓/)
})

test('CodeRabbit editing the comment it already had is a sign', async () => {
  const edited = { ...sign(RABBIT, -1), updated_at: sign(RABBIT, 1).created_at }
  const w = await run({ comments: [edited] })
  assert.deepEqual(w.did('@'), ASKED.slice(0, 1))
})

test('when neither begins it is merged, and it says so', async () => {
  const w = await run({ comments: [] })
  assert.deepEqual(w.did('@'), ASKED)
  assert.match(end(w), /10:08 ! Sin revisión externa: ninguno de los dos ha empezado\n10:08 ✓/)
})

test('cut while it waited, it does not count again', async () => {
  const comments = [sign(RABBIT, 0)]
  let reads = 0
  const checks = async () => {
    if (++reads > 6) throw new Error('cut')
    return []
  }
  const cut = world({ comments, github: { checks } })
  await assert.rejects(cut.run(), /cut/)
  const again = await run({ own: cut.comment(), comments, startsAt: 16 })
  assert.deepEqual(again.did('@'), [])
  assert.match(end(again), /10:18 ! Sin revisión externa: CodeRabbit no ha contestado/)
})

test('the PR that fixes staging asks for its own review and waits for it', async () => {
  const deploys = [deploy('failure', { run_attempt: 2 })]
  const w = await run({ comments: [sign(RABBIT, 0), sign(RABBIT, 16)], deploys })
  assert.equal(w.did('@coderabbitai').length, 2)
  assert.equal(w.comment().match(/! Sin revisión externa: CodeRabbit/g).length, 2)
})
