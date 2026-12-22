import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, failure } from '../../context/_shared/test-support.mjs'
import { check } from './temporaries.mjs'

// The branch is feature/9-process-automation; its issue is read only for an @wip(#9) in a spec.
// biome-ignore lint/complexity/useMaxParams: the tree and the grep output of every case, then what varies.
const ctxWith = (tree, grep, { labels = ['size:M'], pull = false, env, calls } = {}) =>
  context({
    env,
    calls,
    routes: [
      [/^gh api .*issues\/9 /, JSON.stringify({ state: 'open', labels, pull })],
      [
        /^gh api .*issues\/\d+ /,
        JSON.stringify({ state: 'open', labels: ['size:M'], pull: false }),
      ],
      [/^git ls-tree/, tree.join('\n')],
      [/^git grep/, grep],
    ],
  })
const PR_MORE = { labels: ['pr:more'] }

test('passes without .work/ and with @wip only in the README', () => {
  const ctx = ctxWith(
    ['modules/_core/docs/companies.md', 'scripts/work/work.mjs'],
    'head:modules/_core/docs/README.md:44:| `@wip(#n)` | On the `Rule:` |\n',
  )
  assert.deepEqual(check(ctx).errors, [])
})

test('fails on a kept .work/ file and an @wip rule', () => {
  const ctx = ctxWith(
    ['.work/plan.md', 'apps/api/src/index.ts'],
    'head:modules/_core/docs/companies.md:7:  @wip(#9)\n',
  )
  assert.deepEqual(check(ctx).errors, [
    '.work/plan.md must be deleted',
    'modules/_core/docs/companies.md:7: @wip must become @issue',
  ])
})

test('no @wip anywhere is fine', () => {
  assert.deepEqual(check(ctxWith([], failure(1))).errors, [])
})

test('pr:more keeps nothing when the same line also has an @wip of another ticket or of no ticket', () => {
  const grep =
    'head:modules/_core/docs/companies.md:6:  @wip(#9)\n' +
    'head:modules/_core/docs/companies.md:7:  @wip(#9) @wip(#12)\n' +
    'head:modules/_core/docs/companies.md:8:  @wip(#9) @wip(\n' +
    'head:modules/_core/docs/companies.md:9:  @wip(#90)\n' +
    'head:modules/_core/docs/companies.md:10:  @wip(#09)\n'
  assert.deepEqual(check(ctxWith([], grep, PR_MORE)).errors, [
    'modules/_core/docs/companies.md:7: @wip must become @issue',
    'modules/_core/docs/companies.md:8: @wip must become @issue',
    'modules/_core/docs/companies.md:9: @wip must become @issue',
    'modules/_core/docs/companies.md:10: @wip must become @issue',
  ])
})

test('pr:more on a pull request numbered like the branch keeps nothing', () => {
  const grep = 'head:modules/_core/docs/companies.md:7:  @wip(#9)\n'
  assert.deepEqual(check(ctxWith([], grep, { ...PR_MORE, pull: true })).errors, [
    'modules/_core/docs/companies.md:7: @wip must become @issue',
  ])
})

test('no issue is read without an @wip(#n) in a spec', () => {
  const calls = []
  check(ctxWith([], 'head:modules/_core/docs/README.md:44:  @wip(#9)\n', { calls }))
  check(ctxWith([], 'head:modules/_core/docs/companies.md:7:  @wip(\n', { calls }))
  assert.ok(!calls.some((c) => c.startsWith('gh ')), calls.join('\n'))
})
