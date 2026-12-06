import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLOSING_HINT } from '../lib/closing-keywords.mjs'
import { TODO, WIN_PATH } from './work-test-support.mjs'

// Non-literal specifier keeps knip quiet until the module exists; T2 restores a plain import.
const writeProblems = async (text) =>
  (await import(new URL('./write-rules.mjs', import.meta.url).href)).writeProblems(text)
const SECRET = ['ghp', 'A1b2'.repeat(9)].join('_')
const EMAIL = ['someone', 'gmail.com'].join('@')

test('writeProblems: clean text has no problems', TODO, async () => {
  assert.deepEqual(await writeProblems('Invite by email, ticket 9, closes the loop.'), [])
  assert.deepEqual(await writeProblems(''), [])
})

test('writeProblems: a closing keyword before #n', TODO, async () => {
  assert.deepEqual(await writeProblems('This closes #5'), [
    `closes #5 with a closing keyword: ${CLOSING_HINT}`,
  ])
})

test('writeProblems: a machine path', TODO, async () => {
  assert.equal((await writeProblems(`run it in ${WIN_PATH}`)).length, 1)
})

test('writeProblems: a secret and an email of "No entra"', TODO, async () => {
  assert.match((await writeProblems(`token ${SECRET}`)).join('\n'), /looks like a secret/)
  assert.match((await writeProblems(`mail ${EMAIL}`)).join('\n'), /email not allowed/)
})

test('writeProblems: names every problem of a text', TODO, async () => {
  const problems = await writeProblems(`fixes #3 and #4, in ${WIN_PATH}, ${EMAIL}`)
  assert.ok(problems.length >= 4, problems.join('\n'))
})
