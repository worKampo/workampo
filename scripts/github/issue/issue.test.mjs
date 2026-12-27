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

test('moving without --after puts the ticket first', async () => {
  const github = fake()
  await run({ ...github, argv: ['move', '20', '--parent', '5'] })
  const change = { sub_issue_id: 2, before_id: 1 }
  assert.deepEqual(github.writes, [['PATCH', 'issues/5/sub_issues/priority', change]])
})

test('a text that cannot be public is refused before any write', async () => {
  const github = { ...fake(), read: () => ['write to someone', 'company.net'].join('@') }
  await assert.rejects(run({ ...github, argv: ['comment', '10', '--body-file', 'f'] }), /público/)
  assert.deepEqual(github.writes, [])
})
