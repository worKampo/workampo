import assert from 'node:assert/strict'
import { test } from 'node:test'
import { run } from './issue.mjs'

function fake() {
  const writes = []
  const siblings = [
    { id: 1, number: 10 },
    { id: 2, number: 20 },
  ]
  return {
    writes,
    async api(path, { method, body } = {}) {
      if (method) writes.push([method, path, body])
      if (path === 'issues/10/parent') return { number: 5 }
      if (path === 'issues/20/parent') throw Object.assign(new Error('none'), { status: 404 })
      if (path === 'issues' && method) return { id: 3, number: 30, html_url: 'url' }
      return {
        id: Number(path.split('/')[1]) / 10,
        labels: [{ name: 'size:L' }],
        milestone: { number: 7 },
      }
    },
    list: async (path) => (path === 'milestones' ? [{ number: 7, title: 'MVP' }] : siblings),
    read: () => 'the body',
  }
}

test('the rest of a ticket goes right behind it, in its PRD and with its labels', async () => {
  const github = fake()
  const notes = []
  const argv = ['create', '--title', 'Rest', '--body-file', 'f', '--rest-of', '10']
  await run({ ...github, argv, write: (note) => notes.push(note) })
  assert.deepEqual(github.writes, [
    ['POST', 'issues', { title: 'Rest', body: 'the body', labels: ['size:L'], milestone: 7 }],
    ['POST', 'issues/30/dependencies/blocked_by', { issue_id: 1 }],
    ['POST', 'issues/5/sub_issues', { sub_issue_id: 3 }],
    ['PATCH', 'issues/5/sub_issues/priority', { sub_issue_id: 3, after_id: 1 }],
  ])
  assert.deepEqual(notes, [{ ticket: '10', rest: 30 }])
})

test('the rest of a ticket with no PRD is created and noted all the same', async () => {
  const github = fake()
  const notes = []
  const argv = ['create', '--title', 'Rest', '--body-file', 'f', '--rest-of', '20']
  assert.equal(await run({ ...github, argv, write: (note) => notes.push(note) }), 'url')
  assert.deepEqual(notes, [{ ticket: '20', rest: 30 }])
})

/** PRDs in memory, { 11: [70, 71] }, that refuse what GitHub refuses. A ticket's id is its number. */
function prds(start, { failsOrder } = {}) {
  const all = structuredClone(start)
  const parentOf = (n) => Object.keys(all).find((prd) => all[prd].includes(n))
  const refuse = (status) => {
    throw Object.assign(new Error(`GitHub: ${status}`), { status })
  }
  const api = async (path, { method, body } = {}) => {
    const [, number, what, order] = path.split('/')
    const id = body?.sub_issue_id
    if (what === 'parent') return { number: Number(parentOf(Number(number)) ?? refuse(404)) }
    if (!method) return { id: Number(number), state: 'closed' }
    if (!all[number]) refuse(404)
    if (order) {
      if (number === failsOrder) refuse(500)
      const rest = all[number].filter((n) => n !== id)
      const at = body.after_id ? rest.indexOf(body.after_id) + 1 : rest.indexOf(body.before_id)
      all[number] = rest.toSpliced(at, 0, id)
      return
    }
    const from = parentOf(id)
    if (from && !body.replace_parent) refuse(422)
    if (from) all[from] = all[from].filter((n) => n !== id)
    all[number].push(id)
  }
  const list = async (path) => {
    const siblings = all[path.split('/')[1]] ?? refuse(404)
    return siblings.map((n) => ({ id: n, number: n }))
  }
  return { all, move: (...argv) => run({ api, list, argv: ['move', ...argv] }) }
}
const START = { 11: [70, 71, 72], 508: [80, 81] }

test('moving inside the same PRD only changes the order, first without --after', async () => {
  const { all, move } = prds(START)
  assert.equal(await move('72', '--parent', '11'), 'Hecho')
  assert.deepEqual(all, { ...START, 11: [72, 70, 71] })
  await move('72', '--parent', '11', '--after', '70')
  assert.deepEqual(all, { ...START, 11: [70, 72, 71] })
})

test('a ticket changes of PRD, to its place, and it is said', async () => {
  const { all, move } = prds(START)
  const said = await move('71', '--parent', '508', '--after', '80')
  assert.equal(said, '#71 sale del PRD #11 y entra en el PRD #508')
  assert.deepEqual(all, { 11: [70, 72], 508: [80, 71, 81] })
  assert.equal(await move('90', '--parent', '11'), '#90 entra en el PRD #11')
  assert.deepEqual(all[11], [90, 70, 72])
})

test('a change of PRD that fails leaves the ticket where it was', async () => {
  const wrong = prds(START)
  await assert.rejects(
    wrong.move('71', '--parent', '508', '--after', '70'),
    /#70 no está en el PRD/,
  )
  await assert.rejects(wrong.move('71', '--parent', '999'), /404/)
  assert.deepEqual(wrong.all, START)
  const halfway = prds(START, { failsOrder: '508' })
  await assert.rejects(halfway.move('71', '--parent', '508'), /500/)
  assert.deepEqual(halfway.all, START)
})

test('a text that cannot be public is refused before any write', async () => {
  const github = { ...fake(), read: () => ['write to someone', 'company.net'].join('@') }
  await assert.rejects(run({ ...github, argv: ['comment', '10', '--body-file', 'f'] }), /público/)
  assert.deepEqual(github.writes, [])
})
