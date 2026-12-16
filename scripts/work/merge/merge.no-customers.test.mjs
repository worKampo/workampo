import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeIo, merges, PASS, runMerge, SECURITY_PASS } from './merge.test-support.mjs'

// Ticket #501, `pnpm work merge` with the no-customers mode always on (it runs only then): a level 1
// diff is still the person's merge; an additive piece of a migration and apps/api/src/index.ts
// (tagged in docs/procedures/critical-paths.md) count at level 2, so they are not refused as
// level 1 but need the reviewer's security pass at the head.

const MIGRATION = 'packages/db/migrations/0010_x.sql'
const INDEX = 'apps/api/src/index.ts'
const ACCESS = 'modules/_core/src/server/use-cases/access/session.ts'
const LEVEL_1 = /level 1 critical paths; lo fusiona la persona/
const SECURITY_MISSING = /No security reviewer pass/
const ADDITIVE =
  'CREATE TABLE `foo` (`id` text);\n--> statement-breakpoint\nCREATE INDEX `i` ON `foo` (`id`);\n'

const migration = (sql) => ({
  files: [{ status: 'A', path: MIGRATION }],
  contents: { [MIGRATION]: { before: null, after: sql } },
})
const edit = (path) => ({
  files: [path],
  contents: { [path]: { before: 'export const a = 1\n', after: 'export const a = 2\n' } },
})

test('E1: a migration that drops a column is level 1: not merged, the person merges', async () => {
  const io = mergeIo({
    ...migration('ALTER TABLE a DROP COLUMN b;'),
    issueComments: [PASS, SECURITY_PASS],
  })
  const out = await runMerge(io)
  assert.match(out, LEVEL_1)
  assert.ok(out.includes(MIGRATION), out)
  assert.ok(!merges(io), out)
})

test('E1: a file under use-cases/access/ is level 1: not merged, the person merges', async () => {
  const io = mergeIo({ ...edit(ACCESS), issueComments: [PASS, SECURITY_PASS] })
  const out = await runMerge(io)
  assert.match(out, LEVEL_1)
  assert.ok(out.includes(ACCESS), out)
  assert.ok(!merges(io), out)
})

test('E3: a migration that updates data, renames or edits an old migration is level 1 for merge too', async () => {
  const cases = [
    migration("UPDATE a SET b = 'x';"),
    migration('ALTER TABLE a RENAME TO b;'),
    {
      files: ['packages/db/migrations/0001_old.sql'],
      contents: {
        'packages/db/migrations/0001_old.sql': {
          before: 'CREATE TABLE a (id text);',
          after: 'CREATE TABLE a (id text);\nALTER TABLE a ADD b text;',
        },
      },
    },
  ]
  for (const diff of cases) {
    const io = mergeIo({ ...diff, issueComments: [PASS, SECURITY_PASS] })
    const out = await runMerge(io)
    assert.match(out, LEVEL_1)
    assert.ok(!merges(io), out)
  }
})

test('E2: an additive migration alone is not refused as level 1 but needs the security pass at the head', async () => {
  const io = mergeIo({ ...migration(ADDITIVE), issueComments: [PASS] })
  const out = await runMerge(io)
  assert.doesNotMatch(out, LEVEL_1)
  assert.match(out, SECURITY_MISSING)
  assert.match(out, /--reviewer-clean security/)
  assert.ok(!merges(io), out)
})

test('E2: an additive migration with both passes at the head is merged', async () => {
  const io = mergeIo({ ...migration(ADDITIVE), issueComments: [PASS, SECURITY_PASS] })
  const out = await runMerge(io)
  assert.doesNotMatch(out, LEVEL_1)
  assert.doesNotMatch(out, SECURITY_MISSING)
  assert.ok(merges(io), out)
})

test('E4: apps/api/src/index.ts alone is not refused as level 1 but needs the security pass at the head', async () => {
  const io = mergeIo({ ...edit(INDEX), issueComments: [PASS] })
  const out = await runMerge(io)
  assert.doesNotMatch(out, LEVEL_1)
  assert.match(out, SECURITY_MISSING)
  assert.ok(!merges(io), out)
})

test('E4: apps/api/src/index.ts with both passes at the head is merged', async () => {
  const io = mergeIo({ ...edit(INDEX), issueComments: [PASS, SECURITY_PASS] })
  const out = await runMerge(io)
  assert.doesNotMatch(out, LEVEL_1)
  assert.ok(merges(io), out)
})

test("E3: an additive migration together with a level 1 file is still the person's merge", async () => {
  const diff = migration(ADDITIVE)
  const io = mergeIo({
    files: [...diff.files, ACCESS],
    contents: {
      ...diff.contents,
      [ACCESS]: { before: 'export const a = 1\n', after: 'export const a = 2\n' },
    },
    issueComments: [PASS, SECURITY_PASS],
  })
  const out = await runMerge(io)
  assert.match(out, LEVEL_1)
  assert.ok(out.includes(ACCESS), out)
  assert.ok(!merges(io), out)
})

test("E3: an added migration that is a symlink is level 1 with additive text: the person's merge", async () => {
  const io = mergeIo({
    ...migration(ADDITIVE),
    modes: { [MIGRATION]: '120000' },
    issueComments: [PASS, SECURITY_PASS],
  })
  const out = await runMerge(io)
  assert.match(out, LEVEL_1)
  assert.ok(out.includes(MIGRATION), out)
  assert.ok(!merges(io), out)
})

test('E2: an added migration that is a regular executable file is level 2 and is merged', async () => {
  const io = mergeIo({
    ...migration(ADDITIVE),
    modes: { [MIGRATION]: '100755' },
    issueComments: [PASS, SECURITY_PASS],
  })
  const out = await runMerge(io)
  assert.doesNotMatch(out, LEVEL_1)
  assert.ok(merges(io), out)
})
