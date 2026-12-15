import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, issueJson, logOf } from '../context/test-support.mjs'
import { check } from './size.mjs'

// Ticket 496, E4: critical paths in two levels. Level 1 (session, isolation, migrations, billing,
// secrets) needs size:L. Level 2 (the harness and the infrastructure) takes any size and asks for the
// reviewer's security pass, a warning of the check. A diff that in those paths only changes comments
// does not count as critical.
//
// Assumed format of docs/procedures/critical-paths.md: a heading `## Level 1` and a heading
// `## Level 2`, each followed by its `- `glob`` lines. The check reads each critical file's patch
// with `git diff -U0 --no-color --no-ext-diff <base>...<head> -- :(literal)<path>`.

// The node:test equivalent of `it.fails`: green while the body still throws, red once the behaviour
// exists, so the mark is removed then.
const fails = (name, body) =>
  test(name, async () => {
    await assert.rejects(async () => body())
  })

const CRITICAL = [
  '# Critical paths',
  '',
  '## Level 1',
  '',
  '- `packages/db/migrations/**` - schema',
  '- `apps/*/src/_shared/auth/**` - session',
  '',
  '## Level 2',
  '',
  '- `scripts/deploy/**` - deploys',
  '- `.github/workflows/**` - CI',
  '',
].join('\n')

const patch = (path, ...changes) =>
  `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1,0 +1,${changes.length} @@\n${changes.join('\n')}\n`

// patches: path -> the added or removed lines of its -U0 diff, each with its + or - prefix.
function ctxWith({ labels, patches }) {
  return context({
    routes: [
      [/^git log/, logOf([{ sha: 'h1' }])],
      [/^gh api .*issues\/9 /, issueJson('open', labels)],
      [
        /^git diff --name-status -z/,
        Object.keys(patches)
          .map((file) => `M\0${file}\0`)
          .join(''),
      ],
      [
        /^git diff -U0/,
        (args) => {
          const path = args.at(-1).replace(':(literal)', '')
          return patch(path, ...(patches[path] ?? []))
        },
      ],
      [/^git show head:docs\/procedures\/critical-paths.md/, CRITICAL],
    ],
  })
}

const DEPLOY = 'scripts/deploy/run.mjs'
const MIGRATION = 'packages/db/migrations/0009_x.sql'
const AUTH = 'apps/api/src/_shared/auth/session.ts'

fails(
  'E4: size:S touching scripts/deploy/ outside comments passes and asks for the reviewer security pass',
  () => {
    const result = check(ctxWith({ labels: ['size:S'], patches: { [DEPLOY]: ['+const x = 1'] } }))
    assert.deepEqual(result.errors, [])
    const warnings = result.warnings ?? []
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /security/i)
    assert.match(warnings[0], /scripts\/deploy\/run\.mjs/)
  },
)

fails('E4: size:S touching a workflow outside comments passes with the same request', () => {
  const file = '.github/workflows/ci.yml'
  const result = check(ctxWith({ labels: ['size:S'], patches: { [file]: ['+  run: pnpm check'] } }))
  assert.deepEqual(result.errors, [])
  assert.match((result.warnings ?? []).join('\n'), /security/i)
})

test('E4: size:S touching packages/db/migrations/ fails and asks for size:L', () => {
  const result = check(
    ctxWith({
      labels: ['size:S'],
      patches: { [MIGRATION]: ['+ALTER TABLE x ADD COLUMN y TEXT;'] },
    }),
  )
  assert.match(result.errors[0], /needs size:L/)
  assert.match(result.errors[0], /packages\/db\/migrations\/0009_x\.sql/)
})

fails('E4: size:S that in a level 1 path only changes comments passes', () => {
  const result = check(
    ctxWith({ labels: ['size:S'], patches: { [MIGRATION]: ['+-- explains the column', '+'] } }),
  )
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings ?? [], [])

  const ts = check(
    ctxWith({
      labels: ['size:S'],
      patches: { [AUTH]: ['+// why the cookie is httpOnly', '-/* old note */', '+ * more'] },
    }),
  )
  assert.deepEqual(ts.errors, [])
})

test('E4: a level 1 file whose diff mixes a comment and a code line still needs size:L', () => {
  const result = check(
    ctxWith({ labels: ['size:S'], patches: { [AUTH]: ['+// the cookie', '+const maxAge = 60'] } }),
  )
  assert.match(result.errors[0], /needs size:L/)
})

fails('E4: a level 2 diff that only changes comments passes with no security request', () => {
  const result = check(
    ctxWith({ labels: ['size:S'], patches: { [DEPLOY]: ['+// a note', '+/* another */'] } }),
  )
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings ?? [], [])
})

fails('E4: level 2 under size:L still passes, and a level 1 file under size:L passes', () => {
  const level2 = check(ctxWith({ labels: ['size:L'], patches: { [DEPLOY]: ['+const x = 1'] } }))
  assert.deepEqual(level2.errors, [])
  assert.match((level2.warnings ?? []).join('\n'), /security/i)
  const level1 = check(ctxWith({ labels: ['size:L'], patches: { [MIGRATION]: ['+SELECT 1;'] } }))
  assert.deepEqual(level1.errors, [])
})

test('E4: a file with an unknown extension always counts, even when its lines look like comments', () => {
  const result = check(
    ctxWith({
      labels: ['size:S'],
      patches: { 'packages/db/migrations/notes.zzz': ['+// looks like a comment'] },
    }),
  )
  assert.match(result.errors[0], /needs size:L/)
})

fails(
  'E4: a level 2 file that mixes a comment and a code line still asks for the security pass',
  () => {
    const result = check(
      ctxWith({ labels: ['size:S'], patches: { [DEPLOY]: ['+// note', '+const y = 2'] } }),
    )
    assert.deepEqual(result.errors, [])
    assert.match((result.warnings ?? []).join('\n'), /security/i)
  },
)
