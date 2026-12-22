// The backup reviewer dates CodeRabbit's request with every asker, the machine account among them
// (ticket 500): a failure before that request is what the request asks again.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readBackup } from './backup.mjs'

const NOW = Date.parse('2026-12-14T11:45:00Z')
const io = { now: () => new Date(NOW), run: () => '' }
const TRUSTED = ['workampo-dev', 'workampo-agents[bot]']
const ASKERS = [...TRUSTED, 'workampo-agent']
// CodeRabbit's check failed at 11:00; the machine account asked again at 11:30.
const check = { isFailed: true, failedAt: '2026-12-14T11:00:00Z', sourceryRun: null }
const request = {
  user: { login: 'workampo-agent' },
  created_at: '2026-12-14T11:30:00Z',
  body: '@coderabbitai review',
}
const read = (setup) =>
  readBackup(io, {
    repository: 'worKampo/workampo',
    number: 7,
    trusted: TRUSTED,
    check,
    askedAt: request.created_at,
    comments: [request],
    reviews: [],
    ...setup,
  })

test("the machine account's request after a failed check is the request: CodeRabbit is not down", () => {
  assert.equal(read({ askers: ASKERS }).down, null)
})

test('without the askers only the trusted logins date the request: the old failure counts', () => {
  assert.equal(read({}).down, 'failed')
})
