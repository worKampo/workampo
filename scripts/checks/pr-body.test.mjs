import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLOSING_HINT } from '../lib/closing-keywords.mjs'
import { check } from './pr-body.mjs'
import { context, failure, issueJson, logOf, RENOVATE } from './test-support.mjs'

// Ticket 291: the title is read too. PR_TITLE, else the API by PR_NUMBER, else nothing.
const TODO = { todo: 'ticket 291' }
const CLOSING_TITLE = 'feat: invite, closes #9'
const titleError = `the title closes #9 with a closing keyword: ${CLOSING_HINT}`
const TITLE_API = 'gh api repos/worKampo/workampo/pulls/77 --jq .title'
const withTitle = (env, calls = []) =>
  check(
    context({
      env: { PR_BODY: 'PRD #4 · Ticket #9', PR_LABELS: 'type:chore,area:platform', ...env },
      routes: [
        [/^gh api repos\/worKampo\/workampo\/pulls\/77 --jq \.title/, `${CLOSING_TITLE}\n`],
        [/^git log/, logOf([{ sha: 'h1' }])],
        [/^gh api .*issues\/9\/parent/, '4\n'],
        [/^gh api .*issues\/9 /, issueJson()],
      ],
      calls,
    }),
  )

test(
  'a closing keyword in PR_TITLE is an error; a clean title and PR_TITLE over PR_NUMBER pass',
  TODO,
  () => {
    assert.deepEqual(withTitle({ PR_TITLE: CLOSING_TITLE }).errors, [titleError])
    assert.deepEqual(withTitle({ PR_TITLE: 'feat: invite by email' }).errors, [])
    const calls = []
    assert.deepEqual(withTitle({ PR_TITLE: 'feat: ok', PR_NUMBER: '77' }, calls).errors, [])
    assert.ok(!calls.includes(TITLE_API), calls.join('\n'))
  },
)

test(
  'the title is read from the API when only PR_NUMBER is set, and not at all with neither',
  TODO,
  () => {
    const calls = []
    assert.deepEqual(withTitle({ PR_NUMBER: '77' }, calls).errors, [titleError])
    assert.ok(calls.includes(TITLE_API), calls.join('\n'))
    const none = []
    assert.deepEqual(withTitle({}, none).errors, [])
    assert.ok(!none.includes(TITLE_API))
  },
)

const routes = (parent) => [
  [/^git log/, logOf([{ sha: 'h1' }])],
  [/^gh api .*issues\/9\/parent/, parent],
  [/^gh api .*issues\/9 /, issueJson()],
]
const labels = 'type:chore,area:platform'

test('passes with Ticket, PRD of the parent and both labels', () => {
  const ctx = context({
    env: { PR_BODY: 'PRD #4 · Ticket #9', PR_LABELS: labels },
    routes: routes('4\n'),
  })
  assert.deepEqual(check(ctx).errors, [])
})

test('a ticket without parent needs no PRD', () => {
  const ctx = context({
    env: { PR_BODY: 'Ticket #9', PR_LABELS: labels },
    routes: routes(failure(1, 'HTTP 404')),
  })
  assert.deepEqual(check(ctx).errors, [])
})

test('a missing Ticket or PRD line warns; a missing label still fails (ADR-0083)', () => {
  const ctx = context({
    env: { PR_BODY: 'Ticket #90', PR_LABELS: 'type:chore' },
    routes: routes('4\n'),
  })
  const result = check(ctx)
  assert.deepEqual(result.errors, ['the PR needs a area: label'])
  assert.deepEqual(result.warnings, [
    'the body needs "Ticket #9"',
    'the body needs "PRD #4" (parent of #9)',
  ])
})

test('a body with only the Ticket and PRD lines missing passes with warnings', () => {
  const ctx = context({
    env: { PR_BODY: '', PR_LABELS: labels },
    routes: routes('4\n'),
  })
  const result = check(ctx)
  assert.deepEqual(result.errors, [])
  assert.equal(result.warnings.length, 2)
})

test('a complete body has no warnings', () => {
  const ctx = context({
    env: { PR_BODY: 'PRD #4 · Ticket #9', PR_LABELS: labels },
    routes: routes('4\n'),
  })
  assert.deepEqual(check(ctx).warnings, [])
})

test('Renovate only needs the labels', () => {
  const bot = { sha: 'r1', email: RENOVATE, name: 'renovate[bot]' }
  const ctx = (PR_LABELS) =>
    context({
      env: { HEAD_REF: 'renovate/all-minor', PR_BODY: '', PR_LABELS },
      routes: [[/^git log/, logOf([bot])]],
    })
  assert.deepEqual(check(ctx(labels)).errors, [])
  assert.equal(check(ctx('')).errors.length, 2)
})

test('fails when the body closes an issue with a closing keyword', () => {
  const ctx = context({
    env: {
      PR_BODY: 'Ticket #9\n- [ ] After the merge the stg run closes #9',
      PR_LABELS: labels,
    },
    routes: routes(failure(1, 'HTTP 404')),
  })
  assert.deepEqual(check(ctx).errors, [
    'the body closes #9 with a closing keyword: GitHub would close it at the merge; write "ticket N" instead',
  ])
})

test('a Renovate PR with a closing keyword in PR_TITLE fails on the title', TODO, () => {
  const bot = { sha: 'r1', email: RENOVATE, name: 'renovate[bot]' }
  const ctx = context({
    env: {
      HEAD_REF: 'renovate/all-minor',
      PR_BODY: '',
      PR_LABELS: 'type:chore,area:platform',
      PR_TITLE: 'chore(deps): update x, closes #9',
    },
    routes: [[/^git log/, logOf([bot])]],
  })
  assert.deepEqual(check(ctx).errors, [titleError])
})
