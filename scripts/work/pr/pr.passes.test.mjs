import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { prFakeIo, prResponses, REPO } from './pr.test-support.mjs'

// Note 618: `pnpm work pr` refuses a reviewer pass recorded at another head, after merging master
// and before the check; the passes of the head are posted on the PR it opens.
const HEAD = 'a'.repeat(40)
const OLD = 'b'.repeat(40)
const APP_OPENS = { ...CONFIG, work: { ...CONFIG.work, noCustomers: true, appOpensPrs: true } }
const ARGS = { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' }
const POST = `gh api --method POST ${REPO}/issues/50/comments`

const prIo = (passes, overrides = {}) =>
  prFakeIo(
    {
      ...prResponses({ plan: 'Design.', tasks: '# Tasks' }),
      'git rev-parse HEAD': `${HEAD}\n`,
      [`gh api ${REPO}/pulls/50 --jq .head.sha`]: `${HEAD}\n`,
      [`gh api ${REPO}/issues/50/comments`]: '',
      ...overrides,
    },
    {
      env: { GH_TOKEN: TOKEN },
      files: { 'summary.md': 'Adds invitations.', '.work/passes-15.md': passes },
    },
  )
const at = (io, text) => io.calls.findIndex((call) => call.join(' ').startsWith(text))

test('a pass of an older head stops pr before the check and the push', () => {
  const io = prIo(`Reviewer pass: clean at ${OLD}\n`, {
    [`git log --no-merges --format=%s ${OLD}..HEAD`]: 'fix: more\n',
  })
  assert.throws(() => pr(io, { args: ARGS, config: APP_OPENS }), /not of the head aaaaaaa/)
  assert.equal(at(io, 'pnpm check'), -1)
  assert.equal(at(io, 'git push'), -1)
})

test('the passes of the head are posted on the PR once it is open', () => {
  const io = prIo(`Reviewer pass: clean at ${HEAD}\nReviewer pass (security): clean at ${HEAD}\n`)
  pr(io, { args: ARGS, config: APP_OPENS })
  const bodies = io.calls.filter((c) => c.join(' ').startsWith(POST)).map((c) => c.at(-1))
  assert.deepEqual(bodies, [
    `body=Reviewer pass: clean at ${HEAD}`,
    `body=Reviewer pass (security): clean at ${HEAD}`,
  ])
  assert.ok(at(io, 'gh pr create') < at(io, POST))
})

// CodeRabbit on PR #622: pr's own commit that removes .work/ moves the head after the passes were
// checked; they are posted at the new head, which is the PR's.
test("the passes checked before pr's own removal commit are posted at the head after it", () => {
  const H2 = 'd'.repeat(40)
  let committed = false
  const io = prIo(`Reviewer pass: clean at ${HEAD}\n`, {
    'git rev-parse HEAD': () => `${committed ? H2 : HEAD}\n`,
    'git commit': () => {
      committed = true
      return ''
    },
    [`git log --no-merges --format=%s ${HEAD}..HEAD`]:
      'chore: remove ticket 15 temporaries before the PR\n',
    [`git diff --name-only ${HEAD} HEAD`]: '.work/plan.md\n.work/tasks.md\n',
    [`gh api ${REPO}/pulls/50 --jq .head.sha`]: `${H2}\n`,
  })
  pr(io, { args: ARGS, config: APP_OPENS })
  assert.ok(committed)
  const bodies = io.calls.filter((c) => c.join(' ').startsWith(POST)).map((c) => c.at(-1))
  assert.deepEqual(bodies, [`body=Reviewer pass: clean at ${H2}`])
})
