import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLOSING_HINT } from '../../../lib/closing-keywords/closing-keywords.mjs'
import { WIN_PATH } from '../../_shared/work-test-support.mjs'

import { writeProblems as rules } from './write-rules.mjs'

const PROFILE = (ticket) => `name: x
workspace:
  ticket: ${ticket}
`
// Fakes of the readers localPaths takes: the repo's project.yaml, and the person's local file.
const fakeFiles = (local) => ({
  read: (path) => (path === 'project.yaml' ? PROFILE('../tkt-work') : undefined),
  readLocal: () => local,
})
const writeProblems = (text, files = fakeFiles(undefined)) => rules(text, files)
const SECRET = ['ghp', 'A1b2'.repeat(9)].join('_')
const EMAIL = ['someone', 'gmail.com'].join('@')

test('writeProblems: clean text has no problems', async () => {
  assert.deepEqual(await writeProblems('Invite by email, ticket 9, closes the loop.'), [])
  assert.deepEqual(await writeProblems(''), [])
})

test('writeProblems: a closing keyword before #n', async () => {
  assert.deepEqual(await writeProblems('This closes #5'), [
    `closes #5 with a closing keyword: ${CLOSING_HINT}`,
  ])
})

test('writeProblems: a machine path', async () => {
  assert.equal((await writeProblems(`run it in ${WIN_PATH}`)).length, 1)
})

test('writeProblems: a secret and an email of "No entra"', async () => {
  assert.match((await writeProblems(`token ${SECRET}`)).join('\n'), /looks like a secret/)
  assert.match((await writeProblems(`mail ${EMAIL}`)).join('\n'), /email not allowed/)
})

test('writeProblems: names every problem of a text', async () => {
  const problems = await writeProblems(`fixes #3 and closes #4, in ${WIN_PATH}, ${EMAIL}`)
  assert.ok(problems.length >= 4, problems.join('\n'))
})

test('writeProblems: a folder name from the profile or the local file is a problem, its logical name is not', async () => {
  assert.equal((await writeProblems('open the tkt-work folder')).length, 1)
  assert.equal(
    (await writeProblems('open the loc-work folder', fakeFiles(PROFILE('../loc-work')))).length,
    1,
  )
  assert.deepEqual(await writeProblems('open the `ticket` folder'), [])
})
