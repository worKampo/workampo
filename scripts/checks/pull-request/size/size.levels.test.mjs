import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, issueJson, logOf } from '../../context/_shared/test-support.mjs'
import { check } from './size.mjs'

// E4: critical paths in two levels. Level 1 (session, isolation, migrations, billing, secrets) needs
// size:L. Level 2 (the harness and the infrastructure) takes any size and asks for the reviewer's
// security pass, a warning of the check. A diff that in those paths only changes comments does not
// count as critical.
//
// docs/procedures/critical-paths.md has a heading `## Level 1` and a heading `## Level 2`, each
// followed by its `- `glob`` lines. The check reads each critical file at the merge base and at
// the head with `git show --no-textconv <commit>:<path>` and compares them without comments.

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

// One side of a file: its lines of that sign, the - lines at the merge base and the + at the head.
const side = (changes, sign) =>
  changes
    .filter((line) => line.startsWith(sign))
    .map((line) => `${line.slice(1)}\n`)
    .join('')

// patches: path -> its removed and added lines, each with its - or + prefix.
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
      [/^git merge-base base head$/, 'mb\n'],
      // #505: the head mode of a file, read beside its content; every file here is regular.
      [/^git ls-tree -z /, (args) => `100644 blob 0\t${args.at(-1)}\0`],
      [
        /^git show --no-textconv (mb|head):/,
        (args) => {
          const [, rev, path] = args.at(-1).match(/^(mb|head):(.*)$/)
          return side(patches[path] ?? [], rev === 'mb' ? '-' : '+')
        },
      ],
      [/^git show head:docs\/procedures\/critical-paths.md/, CRITICAL],
    ],
  })
}

const DEPLOY = 'scripts/deploy/example.mjs'
const MIGRATION = 'packages/db/migrations/0009_x.sql'
const AUTH = 'apps/api/src/_shared/auth/session.ts'

test('E4: size:S touching scripts/deploy/ outside comments passes and asks for the reviewer security pass', () => {
  const result = check(ctxWith({ labels: ['size:S'], patches: { [DEPLOY]: ['+const x = 1'] } }))
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /security/i)
  assert.match(warnings[0], /scripts\/deploy\/example\.mjs/)
})

test('E4: size:S touching a workflow outside comments passes with the same request', () => {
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

test('E4: size:S that in a level 1 path only changes comments passes', () => {
  const result = check(
    ctxWith({ labels: ['size:S'], patches: { [MIGRATION]: ['+-- explains the column', '+'] } }),
  )
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings ?? [], [])

  const ts = check(
    ctxWith({
      labels: ['size:S'],
      patches: {
        [AUTH]: ['+// why the cookie is httpOnly', '-/* old note */', '+/**', '+ * more', '+ */'],
      },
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

test('E4: a level 2 diff that only changes comments passes with no security request', () => {
  const result = check(
    ctxWith({ labels: ['size:S'], patches: { [DEPLOY]: ['+// a note', '+/* another */'] } }),
  )
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings ?? [], [])
})

test('E4: level 2 under size:L still passes, and a level 1 file under size:L passes', () => {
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

test('E4: a level 2 file that mixes a comment and a code line still asks for the security pass', () => {
  const result = check(
    ctxWith({ labels: ['size:S'], patches: { [DEPLOY]: ['+// note', '+const y = 2'] } }),
  )
  assert.deepEqual(result.errors, [])
  assert.match((result.warnings ?? []).join('\n'), /security/i)
})
