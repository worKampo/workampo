import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runChecks } from './pr.mjs'
import { author, emails, ticket } from './pr.rules.mjs'
import { context, EMAIL, failure, logOf, RENOVATE } from './pr.test-support.mjs'

test('one line per check, and it fails on an error or when it cannot read', () => {
  const lines = []
  const broken = () => {
    throw new Error('gh down')
  }
  const checks = [
    { name: 'Ok', check: () => [] },
    { name: 'Bad', check: () => ['broken'] },
    { name: 'Throws', check: broken },
  ]
  assert.equal(runChecks(checks, { ctx: {}, log: (line) => lines.push(line) }), 2)
  assert.deepEqual(lines, ['PASS Ok', 'FAIL Bad', '  - broken', 'FAIL Throws', '  - gh down'])
})

const pr = (body, issue = '{"state":"open"}') =>
  context({
    env: { PR_BODY: body },
    routes: [
      [/^git log/, logOf([{ sha: 'a1' }])],
      [/^gh api .*issues\/9$/, issue],
    ],
  })

test('a PR names an open issue, and never with a word that closes it', () => {
  assert.deepEqual(ticket.check(pr('What.\n\nRefs: #9')), [])
  assert.match(ticket.check(pr('What, for #9'))[0], /names no ticket/)
  assert.match(ticket.check(pr('Fixes #9\n\nRefs: #9'))[0], /closing word/)
  for (const issue of ['{"state":"closed"}', '{"state":"open","pull_request":{}}'])
    assert.match(ticket.check(pr('Refs: #9', issue))[0], /not an open issue/)
  assert.match(ticket.check(pr('Refs: #9', failure(1, 'HTTP 404')))[0], /not an open issue/)
  assert.throws(() => ticket.check(pr('Refs: #9', failure(1, 'connection refused'))))
})

test('every commit is of the project, and Renovate is exempt from it and from the ticket', () => {
  const other = ['someone', 'example.com'].join('@')
  const by = (ref, commit) =>
    context({ env: { HEAD_REF: ref }, routes: [[/^git log/, logOf([{ sha: 'a1', ...commit }])]] })
  assert.deepEqual(author.check(by('feature/9-x')), [])
  assert.equal(author.check(by('feature/9-x', { email: other })).length, 1)
  const bot = by('renovate/minor', { email: RENOVATE, name: 'renovate[bot]' })
  assert.deepEqual([...author.check(bot), ...ticket.check(bot)], [])
})

test('no real address enters, nor the noreply of another account', () => {
  const found = (...parts) => {
    const text = parts.join('@')
    return emails.check({
      commitEmail: EMAIL,
      addedLines: () => [{ file: 'a.ts', line: 3, text }],
    })
  }
  assert.deepEqual([...found(EMAIL), ...found('ana', 'example.com'), ...found('react', '18')], [])
  assert.equal(found('someone', 'gmail.com').length, 1)
  assert.equal(found('2+other', 'users.noreply.github.com').length, 1)
})
