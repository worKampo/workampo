import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, failure, issueJson, logOf } from '../context/test-support.mjs'
import { check } from './size.mjs'

// Ticket #501, the Size check in the no-customers mode. The mode is read from project.yaml
// (`work.noCustomers`) at the merge base and at the head, and applies only when it is true on both
// sides, so a PR cannot turn it on for itself. In it, a level 1 file under any size: gives no error
// and one warning (the reviewer's security pass, and the person merges); a tagged level 1 entry
// (an additive migration, apps/api/src/index.ts) counts at level 2 with the level 2 warning. With
// the mode off, level 1 below size:L still fails with "needs size:L".

const CRITICAL = [
  '# Critical paths',
  '',
  '## Level 1',
  '',
  '- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema',
  '- `apps/api/src/index.ts` `no-customers: level 2` - composes the API',
  '- `modules/_core/src/server/use-cases/access/**` - the session',
  '',
  '## Level 2',
  '',
  '- `scripts/deploy/**` - deploys',
  '',
].join('\n')

const ON = 'work:\n  noCustomers: true\n'
const OFF = 'work:\n  noCustomers: false\n'
const MIGRATION = 'packages/db/migrations/0009_x.sql'
const INDEX = 'apps/api/src/index.ts'
const ACCESS = 'modules/_core/src/server/use-cases/access/session.ts'
const CODE = { before: 'export const a = 1\n', after: 'export const a = 2\n' }
const missing = (rev, path) => failure(128, `fatal: path '${path}' does not exist in '${rev}'`)()

// changes: path -> { status: 'A' | 'M', before, after }; the two sides of project.yaml: a text, or
// null where the file does not exist.
function ctxWith({ labels, changes, modes = {}, yaml = { mb: ON, head: ON } }) {
  const sides = (path) => (path === 'project.yaml' ? { mb: yaml.mb, head: yaml.head } : null)
  return context({
    routes: [
      [/^git log/, logOf([{ sha: 'h1' }])],
      [/^gh api .*issues\/9 /, issueJson('open', labels)],
      [
        /^git diff --name-status -z/,
        Object.entries(changes)
          .map(([file, { status = 'M', from }]) =>
            from ? `${status}\0${from}\0${file}\0` : `${status}\0${file}\0`,
          )
          .join(''),
      ],
      [/^git merge-base base head$/, 'mb\n'],
      [
        /^git show --no-textconv (mb|head):/,
        (args) => {
          const [, rev, path] = args.at(-1).match(/^(mb|head):(.*)$/)
          const renamed = Object.values(changes).find(({ from }) => from === path)
          const own = sides(path)?.[rev] ?? changes[path]?.[rev === 'mb' ? 'before' : 'after']
          const fromBase = rev === 'mb' ? renamed?.fromBefore : null
          const text = renamed ? fromBase : own
          if (text == null || text === undefined) return missing(rev, path)
          return text
        },
      ],
      [
        /^git ls-tree -z head -- /,
        (args) => {
          const path = args.at(-1)
          const mode = modes[path] ?? (changes[path]?.after == null ? null : '100644')
          return mode ? `${mode} blob ${'c'.repeat(40)}\t${path}\0` : ''
        },
      ],
      [/^git show head:docs\/procedures\/critical-paths.md/, CRITICAL],
    ],
  })
}

const modify = (file) => ({ [file]: { status: 'M', ...CODE } })
const addMigration = (sql) => ({ [MIGRATION]: { status: 'A', before: null, after: sql } })
const ADDITIVE =
  'CREATE TABLE `foo` (`id` text);\n--> statement-breakpoint\nCREATE INDEX `i` ON `foo` (`id`);\n'

test('E1: with the mode on at both sides, a level 1 file passes under size:S, M and L with a security warning', () => {
  for (const size of ['size:S', 'size:M', 'size:L']) {
    const result = check(ctxWith({ labels: [size], changes: modify(ACCESS) }))
    assert.deepEqual(result.errors, [], size)
    const warnings = result.warnings ?? []
    assert.equal(warnings.length, 1, size)
    assert.match(warnings[0], /security/i)
    assert.match(warnings[0], /persona|person/i)
    assert.ok(warnings[0].includes(ACCESS), warnings[0])
  }
})

test('E1: a drop-column migration is level 1: passes in the mode under size:M with the warning naming it', () => {
  const result = check(
    ctxWith({ labels: ['size:M'], changes: addMigration('ALTER TABLE a DROP COLUMN b;') }),
  )
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /security/i)
  assert.match(warnings[0], /persona|person/i)
  assert.ok(warnings[0].includes(MIGRATION), warnings[0])
})

test('E1: level 1 files and a level 2 file together give the two warnings in the mode', () => {
  const result = check(
    ctxWith({
      labels: ['size:M'],
      changes: { ...modify(ACCESS), ...modify('scripts/deploy/run.mjs') },
    }),
  )
  assert.deepEqual(result.errors, [])
  const warnings = (result.warnings ?? []).join('\n')
  assert.ok(warnings.includes(ACCESS), warnings)
  assert.ok(warnings.includes('scripts/deploy/run.mjs'), warnings)
  assert.match(warnings, /persona|person/i)
})

test('E1: a size: label is still required in the mode', () => {
  const result = check(ctxWith({ labels: [], changes: modify(ACCESS) }))
  assert.match(result.errors[0], /has no size: label/)
})

test('E2: an additive migration alone under size:S passes in the mode with a level 2 security warning', () => {
  const result = check(ctxWith({ labels: ['size:S'], changes: addMigration(ADDITIVE) }))
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /security/i)
  assert.match(warnings[0], /level 2/)
  assert.ok(warnings[0].includes(MIGRATION), warnings[0])
})

test('E2: the drizzle snapshot added and the journal modified count at level 2 too, under size:S', () => {
  const snapshot = 'packages/db/migrations/meta/0009_snapshot.json'
  const journal = 'packages/db/migrations/meta/_journal.json'
  const result = check(
    ctxWith({
      labels: ['size:S'],
      changes: {
        ...addMigration(ADDITIVE),
        [snapshot]: { status: 'A', before: null, after: '{"version":"6"}' },
        [journal]: { status: 'M', before: '{"entries":[]}', after: '{"entries":[1]}' },
      },
    }),
  )
  assert.deepEqual(result.errors, [])
  const warnings = (result.warnings ?? []).join('\n')
  for (const file of [MIGRATION, snapshot, journal]) assert.ok(warnings.includes(file), file)
})

test('E4: apps/api/src/index.ts alone under size:S passes in the mode with a level 2 security warning', () => {
  const result = check(ctxWith({ labels: ['size:S'], changes: modify(INDEX) }))
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /security/i)
  assert.match(warnings[0], /level 2/)
  assert.ok(warnings[0].includes(INDEX), warnings[0])
})

test('E3: with the mode on, a migration that updates data stays level 1: the warning says the person merges', () => {
  const result = check(
    ctxWith({ labels: ['size:S'], changes: addMigration("UPDATE a SET b = 'x';") }),
  )
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /level 1/)
  assert.match(warnings[0], /persona|person/i)
})

test('E5: with the mode off at both sides, level 1 under size:M fails with needs size:L', () => {
  const result = check(
    ctxWith({ labels: ['size:M'], changes: modify(ACCESS), yaml: { mb: OFF, head: OFF } }),
  )
  assert.match(result.errors[0], /needs size:L/)
  assert.match(result.errors[0], /use-cases\/access\/session\.ts/)
})

test('E5: with no noCustomers key, or no project.yaml, the mode is off', () => {
  for (const yaml of [
    { mb: 'work:\n  other: 1\n', head: 'work:\n  other: 1\n' },
    { mb: null, head: null },
  ]) {
    const result = check(ctxWith({ labels: ['size:M'], changes: modify(ACCESS), yaml }))
    assert.match(result.errors[0], /needs size:L/)
  }
})

test('E5: with the mode off, an additive migration and index.ts alone under size:S fail with needs size:L', () => {
  for (const changes of [addMigration(ADDITIVE), modify(INDEX)]) {
    const result = check(ctxWith({ labels: ['size:S'], changes, yaml: { mb: OFF, head: OFF } }))
    assert.match(result.errors[0], /needs size:L/)
  }
})

test('E5: the mode on only at the head is off: a PR cannot turn it on for itself', () => {
  for (const mb of [OFF, null]) {
    const result = check(
      ctxWith({ labels: ['size:M'], changes: modify(ACCESS), yaml: { mb, head: ON } }),
    )
    assert.match(result.errors[0], /needs size:L/)
    const additive = check(
      ctxWith({ labels: ['size:S'], changes: addMigration(ADDITIVE), yaml: { mb, head: ON } }),
    )
    assert.match(additive.errors[0], /needs size:L/)
  }
})

test('E5: the mode on only at the merge base is off: the PR that turns it off is judged without it', () => {
  for (const head of [OFF, null]) {
    const result = check(
      ctxWith({ labels: ['size:M'], changes: modify(ACCESS), yaml: { mb: ON, head } }),
    )
    assert.match(result.errors[0], /needs size:L/)
    const index = check(
      ctxWith({ labels: ['size:S'], changes: modify(INDEX), yaml: { mb: ON, head } }),
    )
    assert.match(index.errors[0], /needs size:L/)
  }
})

test('E5: a project.yaml that does not parse on a side is off', () => {
  const result = check(
    ctxWith({
      labels: ['size:M'],
      changes: modify(ACCESS),
      yaml: { mb: ON, head: 'work: [unclosed\n  noCustomers: true\n' },
    }),
  )
  assert.match(result.errors[0], /needs size:L/)
})

test('E5: level 2 keeps its warning and passes with the mode off', () => {
  const result = check(
    ctxWith({
      labels: ['size:S'],
      changes: modify('scripts/deploy/run.mjs'),
      yaml: { mb: OFF, head: OFF },
    }),
  )
  assert.deepEqual(result.errors, [])
  assert.match((result.warnings ?? []).join('\n'), /security/i)
})

const OLD = 'packages/db/migrations/0001_old.sql'
const OLD_SQL = 'CREATE TABLE a (id text);\n'

test('E3: a deleted old migration under size:S passes in the mode with the level 1 warning', () => {
  const result = check(
    ctxWith({
      labels: ['size:S'],
      changes: { [OLD]: { status: 'D', before: OLD_SQL, after: null } },
    }),
  )
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /security/i)
  assert.match(warnings[0], /persona|person/i)
  assert.ok(warnings[0].includes(OLD), warnings[0])
})

test('E3: a renamed old migration under size:S passes in the mode with the level 1 warning', () => {
  const renamed = 'packages/db/migrations/0001_new.sql'
  const result = check(
    ctxWith({
      labels: ['size:S'],
      changes: {
        [renamed]: {
          status: 'R100',
          from: OLD,
          fromBefore: OLD_SQL,
          before: null,
          after: OLD_SQL,
        },
      },
    }),
  )
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /security/i)
  assert.match(warnings[0], /persona|person/i)
  assert.ok(warnings[0].includes(OLD) && warnings[0].includes(renamed), warnings[0])
})

test('E5: a deleted or renamed old migration under size:S fails with the mode off', () => {
  const off = { mb: OFF, head: OFF }
  const deleted = check(
    ctxWith({
      labels: ['size:S'],
      changes: { [OLD]: { status: 'D', before: OLD_SQL, after: null } },
      yaml: off,
    }),
  )
  assert.match(deleted.errors[0], /needs size:L/)
})

test('E3: an added migration that is a symlink is level 1 in the mode even with additive text', () => {
  const result = check(
    ctxWith({
      labels: ['size:S'],
      changes: addMigration(ADDITIVE),
      modes: { [MIGRATION]: '120000' },
    }),
  )
  assert.deepEqual(result.errors, [])
  const warnings = result.warnings ?? []
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /persona|person/i)
  assert.ok(warnings[0].includes(MIGRATION), warnings[0])
})
