import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, issueJson } from '../context/test-support.mjs'
import { check } from './temporaries.mjs'

// Ticket 496, E5: while the ticket's issue carries the label `pr:more`, the living specs keep
// `@wip(#n)` for that ticket only; `.work/` stays forbidden. The branch is feature/9-process-automation.

// The node:test equivalent of `it.fails`: green while the body still throws, red once the behaviour
// exists, so the mark is removed then.
const fails = (name, body) =>
  test(name, async () => {
    await assert.rejects(async () => body())
  })

const ctxWith = ({ labels, tree = ['modules/_core/docs/companies.md'], grep }) =>
  context({
    routes: [
      [/^gh api .*issues\/9 /, issueJson('open', labels)],
      [/^git ls-tree/, tree.join('\n')],
      [/^git grep/, grep],
    ],
  })
const WIP_9 = 'head:modules/_core/docs/companies.md:7:  @wip(#9)\n'
const WIP_12 = 'head:modules/_core/docs/access.md:3:  @wip(#12)\n'

fails('E5: an @wip(#9) in the spec passes while issue 9 carries pr:more', () => {
  const ctx = ctxWith({ labels: ['size:L', 'pr:more'], grep: WIP_9 })
  assert.deepEqual(check(ctx).errors, [])
})

test('E5: without pr:more the same @wip(#9) fails, as always', () => {
  const ctx = ctxWith({ labels: ['size:L'], grep: WIP_9 })
  assert.deepEqual(check(ctx).errors, [
    'modules/_core/docs/companies.md:7: @wip must become @issue',
  ])
})

fails("E5: pr:more lets through @wip of its own ticket only, not another ticket's", () => {
  const ctx = ctxWith({ labels: ['size:L', 'pr:more'], grep: WIP_9 + WIP_12 })
  assert.deepEqual(check(ctx).errors, ['modules/_core/docs/access.md:3: @wip must become @issue'])
})

test('E5: with pr:more a kept .work/ file still fails', () => {
  const ctx = ctxWith({ labels: ['pr:more'], tree: ['.work/plan.md'], grep: WIP_9 })
  assert.ok(check(ctx).errors.includes('.work/plan.md must be deleted'))
})
