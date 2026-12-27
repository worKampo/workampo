import assert from 'node:assert/strict'
import { test } from 'node:test'
import { branch, plan, world } from './steps.test-support.mjs'

test('a commit says its step while the plan has open ones, and the error says which', (t) => {
  const { files, tell, commit, git } = world(t)
  assert.equal(commit(), null, 'without a plan nothing is asked')
  files.write('plan.md', plan)
  tell('one')
  assert.equal(commit('1'), null)
  assert.match(git('log', '-1', '--format=%B'), /\n\nStep: 1\nRefs: #1$/)
  assert.match(commit(), /does not say its step[\s\S]*2\. Two\n {2}3\. Three\n {2}4\. Four/)
  assert.match(commit('7'), /has 4 steps, and no step 7/)
  tell('all')
  assert.equal(commit('2, 3, 4'), null)
  assert.equal(commit(), null, 'with the plan done nothing is asked')
})

test('a commit that ends a step needs a new line in the diary, and the next of it does not', (t) => {
  const { files, tell, commit, git } = world(t)
  files.write('plan.md', plan)
  assert.match(commit('1'), /diary\.md has no new line/)
  tell('one')
  assert.equal(commit('1'), null)
  assert.equal(commit('1'), null)
  assert.match(commit('2'), /ends step 2, and .*no new line/)
  tell('two')
  assert.equal(commit('2'), null)
  // Undone and made again, its line is still its own.
  git('reset', '-q', '--hard', 'HEAD~1')
  assert.equal(commit('2'), null)
  assert.match(commit('3'), /no new line/)
})

test('steps made again keep their lines, also when the branch was uploaded in between', (t) => {
  const { files, folder, tell, commit, git } = world(t)
  files.write('plan.md', plan)
  for (const step of ['1', '2', '3']) {
    tell(step)
    assert.equal(commit(step), null)
  }
  folder.push({ branch, number: 1 })
  git('reset', '-q', '--hard', 'HEAD~2')
  folder.push({ branch, number: 1 })
  assert.equal(git('rev-list', '--count', '--merges', 'HEAD'), '1')
  assert.equal(commit('2'), null)
  assert.equal(commit('3'), null)
  assert.match(commit('4'), /no new line/)
})

test('a plan with the line breaks of Windows has its steps', (t) => {
  const { files, tell, commit } = world(t)
  files.write('plan.md', plan.replaceAll('\n', '\r\n'))
  assert.match(commit(), /1\. One\n {2}2\. Two/)
  tell('one')
  assert.equal(commit('1'), null)
})

test('a mark made by hand is not a commit, once pnpm go says which steps are done', (t) => {
  const { files, commit } = world(t)
  files.write('plan.md', plan.replaceAll('[ ]', '[x]'))
  files.write('steps.json', '{"done":[1]}')
  assert.match(commit(), /Steps left:\n {2}2\. Two/)
  files.write('steps.json', '{"done":[1,2,3,4]}')
  assert.equal(commit(), null)
})

test('joining branches needs no step, and git revert opens again the one it undoes', (t) => {
  const { files, tell, commit, git } = world(t)
  files.write('plan.md', plan)
  tell('one')
  commit('1')
  const first = git('rev-parse', 'HEAD')
  git('switch', '-q', '-c', 'other', 'HEAD~1')
  git('commit', '-q', '--allow-empty', '-m', 'chore: other')
  git('switch', '-q', 'feature/1-token')
  git('merge', '-q', '--no-ff', 'other', '-m', 'chore: join them')
  git('revert', '--no-edit', first)
  assert.match(commit(), /Steps left:\n {2}1\. One/)
})
