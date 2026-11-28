import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refsTicket } from '../../commitlint.config.mjs'
import { ticketEnv } from './commit-msg.mjs'

test('a ticket branch passes its number to commitlint', () => {
  assert.deepEqual(ticketEnv('feature/198-the-local-commit-msg-hook'), { TICKET: '198' })
  assert.deepEqual(ticketEnv('bugfix/201-a-cached-web-build'), { TICKET: '201' })
  assert.deepEqual(ticketEnv('hotfix/7-x'), { TICKET: '7' })
})

test('master, a renovate branch and a detached HEAD pass no ticket, as before', () => {
  for (const branch of ['master', 'renovate/vite-8.x', 'HEAD', ''])
    assert.deepEqual(ticketEnv(branch), {}, branch)
})

test('with the branch ticket, a message without its Refs or with another fails', () => {
  const { TICKET } = ticketEnv('feature/198-the-local-commit-msg-hook')
  const check = (raw) => refsTicket({ raw }, 'always', TICKET)[0]

  assert.equal(check('fix: x\n\nRefs: #198\n'), true)
  assert.equal(check('fix: x\n\nTicket #198\n'), false)
  assert.equal(check('fix: x\n\nRefs: #93\n'), false)
})
