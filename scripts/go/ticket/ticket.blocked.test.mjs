import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './ticket.test-support.mjs'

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
  const open = world({ own: own.replace('<!-- pnpm-go {', '<!-- pnpm-go {"pr":50,') })
  assert.equal((await open.run()).why, 'Pon esto en lefthook.yml')
  assert.deepEqual(open.did('build', 'merge', 'close'), [])
})
