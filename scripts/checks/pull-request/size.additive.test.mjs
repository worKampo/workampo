import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, failure, issueJson, logOf } from '../context/test-support.mjs'
import { check } from './size.mjs'

// Ticket #505, the Size check with the `no-customers: level 2 if additive` tag on the migrations.
// In the mode (on at the merge base and at the head), an added migration that SQLite says only adds
// counts at level 2: under size:S or size:M it passes with only the level 2 warning (the reviewer's
// security pass). A migration that is not additive stays a level 1 warning (the person merges), and
// with the mode off on either side it needs size:L, as before. The check gives the analysis the head
// mode of each file (`git ls-tree -z <head> -- <path>`) and the database folder at the merge base
// (`git ls-tree -z <merge base> -- <folder>/`, then each blob).
//
// T1 of #505: each test is `todo` until T4 lands.

const T4 = { todo: 'T4 of #505: the Size check gives mode and filesAtBase' }
const CRITICAL = [
  '# Critical paths',
  '',
  '## Level 1',
  '',
  '- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema',
  '- `modules/_core/src/server/use-cases/access/**` - the session',
  '',
].join('\n')

const ON = 'work:\n  noCustomers: true\n'
const OFF = 'work:\n  noCustomers: false\n'
const SHARD = 'packages/db/migrations/shard.d1'
const BASE_SQL = `${SHARD}/0000_companies.sql`
const LOTS = `${SHARD}/0001_create_lots.sql`
const SNAPSHOT = `${SHARD}/meta/0001_snapshot.json`
const COMPANIES = 'CREATE TABLE `companies` (`id` text PRIMARY KEY NOT NULL, `name` text);\n'
const LOTS_SQL =
  'CREATE TABLE `lots` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`company_id` text NOT NULL REFERENCES `companies`(`id`)\n);\n--> statement-breakpoint\nCREATE INDEX `idx_lots__company_id` ON `lots` (`company_id`);\n'
const UPDATE_SQL = "UPDATE companies SET name = 'x';\n"

// The shard folder at the merge base, as `git ls-tree -z mb -- <folder>/` lists it.
const AT_BASE = [
  { path: BASE_SQL, mode: '100644', type: 'blob', oid: 'o0', text: COMPANIES },
  { path: `${SHARD}/meta`, mode: '040000', type: 'tree', oid: 't0', text: null },
]
const entry = ({ mode, type = 'blob', oid, path }) => `${mode} ${type} ${oid}\t${path}\0`

// changes: path -> { status, before, after, mode (at the head) }; yaml: the sides of project.yaml.
// base: the folder's entries, or a function that answers (or throws) for its listing.
function ctxWith({ labels, changes, yaml = { mb: ON, head: ON }, base = AT_BASE, calls }) {
  const baseFiles = Array.isArray(base) ? base : []
  const textAt = (rev, path) => {
    if (path === 'project.yaml') return yaml[rev]
    if (rev === 'mb')
      return baseFiles.find((file) => file.path === path)?.text ?? changes[path]?.before
    return changes[path]?.after
  }
  const headMode = (path) => {
    if (path === 'project.yaml') return yaml.head == null ? null : '100644'
    const change = changes[path]
    if (!change || change.after == null) return null
    return change.mode ?? '100644'
  }
  const lsTree = (args) => {
    const [rev, path] = [args[2], args.at(-1)]
    if (rev === 'mb' && path.replace(/\/$/, '') === SHARD) {
      if (typeof base === 'function') return base()
      return base.map(entry).join('')
    }
    const mode = rev === 'head' ? headMode(path) : null
    return mode ? entry({ mode, oid: `h-${path}`, path }) : ''
  }
  return context({
    calls,
    routes: [
      [/^git log/, logOf([{ sha: 'h1' }])],
      [/^gh api .*issues\/9 /, issueJson('open', labels)],
      [
        /^git diff --name-status -z/,
        Object.entries(changes)
          .map(([file, { status }]) => `${status}\0${file}\0`)
          .join(''),
      ],
      [/^git merge-base base head$/, 'mb\n'],
      [/^git ls-tree -z (mb|head) -- /, lsTree],
      [
        /^git cat-file blob /,
        (args) => {
          const oid = args.at(-1)
          const file = baseFiles.find((f) => f.oid === oid)
          if (file) return file.text
          const path = oid.replace(/^h-/, '')
          return changes[path]?.after ?? failure(128, `fatal: Not a valid object name ${oid}`)()
        },
      ],
      [
        /^git show --no-textconv (mb|head):/,
        (args) => {
          const [, rev, path] = args.at(-1).match(/^(mb|head):(.*)$/)
          const text = textAt(rev, path)
          if (text == null)
            return failure(128, `fatal: path '${path}' does not exist in '${rev}'`)()
          return text
        },
      ],
      [/^git show head:docs\/procedures\/critical-paths.md/, CRITICAL],
    ],
  })
}

const addLots = { [LOTS]: { status: 'A', before: null, after: LOTS_SQL } }
const addSnapshot = { [SNAPSHOT]: { status: 'A', before: null, after: '{"version":"6"}' } }

test(
  'E1: an additive migration and its meta json under size:S or size:M pass in the mode with only the level 2 warning',
  T4,
  () => {
    for (const size of ['size:S', 'size:M']) {
      const result = check(ctxWith({ labels: [size], changes: { ...addLots, ...addSnapshot } }))
      assert.deepEqual(result.errors, [], size)
      const warnings = result.warnings ?? []
      assert.equal(warnings.length, 1, warnings.join('\n'))
      assert.match(warnings[0], /level 2/)
      assert.match(warnings[0], /security/i)
      assert.doesNotMatch(warnings[0], /persona|person merges/i)
      assert.ok(warnings[0].includes(LOTS) && warnings[0].includes(SNAPSHOT), warnings[0])
    }
  },
)

test(
  'E1: the check reads the head mode of the migration and the shard folder at the merge base',
  T4,
  () => {
    const calls = []
    check(ctxWith({ labels: ['size:S'], changes: addLots, calls }))
    assert.ok(calls.includes(`git ls-tree -z head -- ${LOTS}`), calls.join('\n'))
    assert.ok(
      calls.some((call) =>
        /^git ls-tree -z mb -- packages\/db\/migrations\/shard\.d1\/?$/.test(call),
      ),
      calls.join('\n'),
    )
  },
)

test(
  'E3: a migration that is not additive stays a level 1 warning in the mode: the person merges',
  T4,
  () => {
    const changes = { [`${SHARD}/0001_fix.sql`]: { status: 'A', before: null, after: UPDATE_SQL } }
    const result = check(ctxWith({ labels: ['size:S'], changes }))
    assert.deepEqual(result.errors, [])
    const warnings = result.warnings ?? []
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /level 1/)
    assert.match(warnings[0], /persona|person/i)
  },
)

test(
  'E7: with the mode off at the base or at the head, the additive migration needs size:L',
  T4,
  () => {
    for (const yaml of [
      { mb: OFF, head: OFF },
      { mb: OFF, head: ON },
      { mb: ON, head: OFF },
      { mb: null, head: ON },
    ]) {
      const result = check(ctxWith({ labels: ['size:M'], changes: addLots, yaml }))
      assert.match(result.errors[0] ?? '', /needs size:L/, JSON.stringify(yaml))
      assert.ok(result.errors[0].includes(LOTS), result.errors[0])
    }
  },
)

test('S6: the added migration as a symlink or a submodule at the head is level 1', T4, () => {
  for (const mode of ['120000', '160000']) {
    const changes = { [LOTS]: { ...addLots[LOTS], mode } }
    const warnings = (check(ctxWith({ labels: ['size:S'], changes })).warnings ?? []).join('\n')
    assert.match(warnings, /level 1/, mode)
    assert.match(warnings, /persona|person/i, mode)
  }
})

test('E6: an added migration beside a deleted one is level 1', T4, () => {
  const changes = { ...addLots, [BASE_SQL]: { status: 'D', before: COMPANIES, after: null } }
  const warnings = (check(ctxWith({ labels: ['size:S'], changes })).warnings ?? []).join('\n')
  assert.match(warnings, /level 1/)
  assert.ok(warnings.includes(LOTS), warnings)
})

test('S7: when the folder at the merge base cannot be read, the migration is level 1', T4, () => {
  const base = failure(128, 'fatal: not a tree object')
  const warnings = (
    check(ctxWith({ labels: ['size:S'], changes: addLots, base })).warnings ?? []
  ).join('\n')
  assert.match(warnings, /level 1/)
  assert.ok(warnings.includes(LOTS), warnings)
})
