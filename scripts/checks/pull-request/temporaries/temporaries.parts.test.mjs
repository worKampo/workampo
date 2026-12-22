import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, issueJson } from '../../context/_shared/test-support.mjs'
import { check } from './temporaries.mjs'

// Ticket 496, E5: while a ticket's issue carries the label `pr:more`, the living specs keep
// `@wip(#n)` for that ticket only; `.work/` stays forbidden. The branch is feature/9-process-automation
// unless a case names another; issue 9 has the labels of the case and any other issue only a size.

const ctxWith = ({
  labels,
  state = 'open',
  tree = ['modules/_core/docs/companies.md'],
  grep,
  env,
  calls,
}) =>
  context({
    env,
    calls,
    routes: [
      [/^gh api .*issues\/9 /, issueJson(state, labels)],
      [/^gh api .*issues\/\d+ /, issueJson('open', ['size:M'])],
      [/^git ls-tree/, tree.join('\n')],
      [/^git grep/, grep],
    ],
  })
const WIP_9 = 'head:modules/_core/docs/companies.md:7:  @wip(#9)\n'
const WIP_12 = 'head:modules/_core/docs/access.md:3:  @wip(#12)\n'

test('E5: an @wip(#9) in the spec passes while issue 9 carries pr:more', () => {
  const ctx = ctxWith({ labels: ['size:L', 'pr:more'], grep: WIP_9 })
  assert.deepEqual(check(ctx).errors, [])
})

test('E5: without pr:more the same @wip(#9) fails, as always', () => {
  const ctx = ctxWith({ labels: ['size:L'], grep: WIP_9 })
  assert.deepEqual(check(ctx).errors, [
    'modules/_core/docs/companies.md:7: @wip must become @issue',
  ])
})

test('E5: pr:more lets through the @wip of the ticket that carries it, not of another', () => {
  const ctx = ctxWith({ labels: ['size:L', 'pr:more'], grep: WIP_9 + WIP_12 })
  assert.deepEqual(check(ctx).errors, ['modules/_core/docs/access.md:3: @wip must become @issue'])
})

test('E5: with pr:more a kept .work/ file still fails', () => {
  const ctx = ctxWith({ labels: ['pr:more'], tree: ['.work/plan.md'], grep: WIP_9 })
  assert.ok(check(ctx).errors.includes('.work/plan.md must be deleted'))
})

// A part of ticket 9 merged with its `@wip(#9)` kept: every branch built on master inherits it.
const OTHER = { HEAD_REF: 'feature/12-other-ticket' }

test("an @wip(#9) inherited from master passes on another ticket's branch while #9 carries pr:more", () => {
  const ctx = ctxWith({ labels: ['size:L', 'pr:more'], grep: WIP_9, env: OTHER })
  assert.deepEqual(check(ctx).errors, [])
  const renovate = ctxWith({ labels: ['pr:more'], grep: WIP_9, env: { HEAD_REF: 'renovate/x' } })
  assert.deepEqual(check(renovate).errors, [])
})

test("an inherited @wip(#9) fails on another ticket's branch once #9 has no pr:more or is closed", () => {
  const error = ['modules/_core/docs/companies.md:7: @wip must become @issue']
  assert.deepEqual(check(ctxWith({ labels: ['size:L'], grep: WIP_9, env: OTHER })).errors, error)
  const closed = ctxWith({ labels: ['pr:more'], state: 'closed', grep: WIP_9, env: OTHER })
  assert.deepEqual(check(closed).errors, error)
})

test('each issue named by an @wip is read once, however many lines name it', () => {
  const calls = []
  const grep = `${WIP_9}head:modules/_core/docs/access.md:4:  @wip(#9)\n${WIP_12}`
  const ctx = ctxWith({ labels: ['pr:more'], grep, env: OTHER, calls })
  assert.deepEqual(check(ctx).errors, ['modules/_core/docs/access.md:3: @wip must become @issue'])
  const reads = calls.filter((c) => c.startsWith('gh '))
  assert.equal(reads.filter((c) => /issues\/9 /.test(c)).length, 1, reads.join('\n'))
  assert.equal(reads.filter((c) => /issues\/12 /.test(c)).length, 1, reads.join('\n'))
})
