import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConsole } from '../go.console.mjs'
import { openDiary, textOf } from '../go.diary.mjs'
import { branch, plan, world } from './steps.test-support.mjs'

/** The ticket's diary over a real repository. `open` starts `pnpm go` again. */
function tracked(t, own) {
  const real = world(t)
  let saved = own
  const view = createConsole({ out: { write() {} } })
  const gh = {
    async saveComment({ body }) {
      saved = body
    },
  }
  const open = () =>
    openDiary({
      ...{ gh, ticket: { number: 1 }, branch, files: real.files, folder: real.folder, view },
      ...{ own: saved && { id: 1, body: saved }, now: () => new Date(2026, 11, 27, 8, 48) },
    })
  const marks = () => real.files.read('plan.md').match(/\[[ x]\]/g)
  return { ...real, open, marks: () => marks().join('').replaceAll(/[[\]]/g, '') }
}
const said = ({ entries }) => entries.map(textOf)

test('each step is marked by its commit, and the diary says when the next begins', async (t) => {
  const { open, files, tell, commit, marks } = tracked(t)
  const diary = await open()
  await diary.begin()
  await diary.sync()
  files.write('plan.md', plan)
  await diary.sync({ isWriting: true })
  // Without its line break: its step is over, so it is whole.
  files.write('diary.md', '✓ one')
  commit('1')
  await diary.sync({ isWriting: true })
  assert.equal(marks(), 'x   ')
  files.write('diary.md', '✓ one\n✓ two and three\n')
  commit('2, 3')
  commit('3')
  await diary.sync({ isWriting: true })
  assert.equal(marks(), 'xxx ')
  tell('four')
  commit('4')
  await diary.sync()
  assert.equal(marks(), 'xxxx')
  assert.deepEqual(said(diary), [
    ...['▶ Empieza', '▶ Paso 1 de 7: One', '✓ one', '▶ Paso 2 de 7: Two'],
    ...['✓ two and three', '▶ Paso 4 de 7: Four', '✓ four'],
  ])
})

test('an undone commit opens its step again, also in GitHub, and a cut repeats no line', async (t) => {
  const { open, files, folder, git, tell, commit, marks } = tracked(t)
  const first = await open()
  await first.begin()
  files.write('plan.md', plan)
  await first.sync()
  tell('one')
  commit('1')
  await first.sync()
  tell('two')
  commit('2')
  folder.push({ branch, number: 1 })
  await first.sync()
  assert.equal(marks(), 'xx  ')
  git('reset', '-q', '--hard', 'HEAD~1')
  tell('again')
  commit('1')
  folder.push({ branch, number: 1 })
  assert.equal(git('rev-list', '--count', '--merges', 'HEAD'), '1')
  // A mark made by hand does not count either.
  files.write('plan.md', files.read('plan.md').replace('[ ] Four', '[x] Four'))
  const second = await open()
  assert.equal(marks(), 'x   ')
  await second.begin()
  await second.sync()
  const steps = said(second).filter((text) => text.startsWith('▶ Paso'))
  assert.deepEqual(
    steps,
    [1, 2, 3].map((n) => `▶ Paso ${n} de 7: ${['One', 'Two', 'Three'][n - 1]}`),
  )
})

test('a line sent after a cut still counts for its step, and only for it', async (t) => {
  const { open, files, tell, commit } = tracked(t)
  const first = await open()
  await first.begin()
  files.write('plan.md', plan)
  tell('one')
  await first.sync()
  const second = await open()
  await second.begin()
  assert.equal(files.read('diary.md'), '')
  assert.equal(commit('1'), null)
  assert.match(commit('2'), /no new line/)
  await second.sync()
  assert.equal(said(second).filter((text) => text === '✓ one').length, 1)
})

test('a ticket halfway from before keeps the steps marked by hand', async (t) => {
  const state = JSON.stringify({ status: 'parado', branch, interventions: 0, since: 0 })
  const steps = plan.replace('[ ] One', '[x] One').replace('[ ] Two', '[x] Two')
  const own = `<!-- pnpm-go ${state} -->\n### Plan\n\n${steps}\n### Diario\n\n10:00 ▶ Empieza`
  const { open, tell, commit, marks } = tracked(t, own)
  const diary = await open()
  await diary.begin()
  assert.equal(marks(), 'xx  ')
  tell('three')
  assert.equal(commit('3'), null)
  await diary.sync()
  assert.equal(marks(), 'xxx ')
  // Built, a branch without these commits changes nothing: it is the fix after the merge.
  diary.state.isBuilt = true
  diary.state.branch = 'master'
  await diary.sync()
  assert.equal(marks(), 'xxx ')
  assert.equal(commit(), null)
})
