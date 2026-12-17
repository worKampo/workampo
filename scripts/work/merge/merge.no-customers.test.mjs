import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BASE, mergeIo, merges, PASS, runMerge, SECURITY_PASS } from './merge.test-support.mjs'

// Ticket #501, `pnpm work merge` with the no-customers mode always on (it runs only then): a level 1
// diff is still the person's merge, every migration included; apps/api/src/index.ts (tagged in
// docs/procedures/critical-paths.md) counts at level 2, so it is not refused as level 1 but needs
// the reviewer's security pass at the head.

const MIGRATION = 'packages/db/migrations/0010_x.sql'
const INDEX = 'apps/api/src/index.ts'
const ACCESS = 'modules/_core/src/server/use-cases/access/session.ts'
const LEVEL_1 = /level 1 critical paths; lo fusiona la persona/
const SECURITY_MISSING = /No security reviewer pass/
const CREATE_ONLY =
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

test("E3: an added migration that only creates a table is level 1 too: the person's merge", async () => {
  const io = mergeIo({ ...migration(CREATE_ONLY), issueComments: [PASS, SECURITY_PASS] })
  const out = await runMerge(io)
  assert.match(out, LEVEL_1)
  assert.ok(out.includes(MIGRATION), out)
  assert.ok(!merges(io), out)
})

test("E3: the drizzle snapshot of that migration is level 1 too: the person's merge", async () => {
  const meta = 'packages/db/migrations/meta/0010_snapshot.json'
  const diff = migration(CREATE_ONLY)
  const io = mergeIo({
    files: [...diff.files, { status: 'A', path: meta }],
    contents: { ...diff.contents, [meta]: { before: null, after: '{"version":"6"}' } },
    issueComments: [PASS, SECURITY_PASS],
  })
  const out = await runMerge(io)
  assert.match(out, LEVEL_1)
  assert.ok(out.includes(meta), out)
  assert.ok(!merges(io), out)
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

// Ticket #505: with the migrations tagged `no-customers: level 2 if additive` in
// docs/procedures/critical-paths.md (T5), an added migration of a `<name>.d1/` folder that SQLite
// says only adds counts at level 2: no level 1 gate, but the reviewer's security pass at the head.
// One that is not additive, or not a regular file, stays the person's merge. merge reads the folder
// at the merge base (`filesAtBase`) and the head mode through readDiff.
const ADDITIVE = { todo: 'T4 and T5 of #505: merge applies the tag' }
const SHARD = 'packages/db/migrations/shard.d1'
const BASE_SQL = `${SHARD}/0000_companies.sql`
const LOTS = `${SHARD}/0001_create_lots.sql`
const COMPANIES = 'CREATE TABLE `companies` (`id` text PRIMARY KEY NOT NULL, `name` text);\n'
const LOTS_SQL =
  'CREATE TABLE `lots` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`company_id` text NOT NULL REFERENCES `companies`(`id`)\n);\n--> statement-breakpoint\nCREATE INDEX `idx_lots__company_id` ON `lots` (`company_id`);\n'

// #505: a folder at the merge base, as `git ls-tree -z <merge base> -- <folder>/` lists it: entries
// `{ path, mode, text }` (each blob read by its object name or by `<merge base>:<path>`), or an
// Error that git throws. Gives the `overrides` and the `contents` of mergeIo.
const listed = ({ path, mode }) =>
  `${mode} ${mode === '040000' ? 'tree' : 'blob'} b-${path}\t${path}\0`
const atBase = (entries) => {
  const files = entries instanceof Error ? [] : entries
  return {
    overrides: {
      [`git ls-tree -z ${BASE} -- `]: () =>
        entries instanceof Error ? entries : files.map(listed).join(''),
      'git cat-file blob b-': (args) => files.find(({ path }) => `b-${path}` === args.at(-1))?.text,
    },
    contents: Object.fromEntries(files.map(({ path, text }) => [path, { before: text }])),
  }
}

const shardMigration = (
  sql,
  { modes = {}, base = [{ path: BASE_SQL, mode: '100644', text: COMPANIES }] } = {},
) => {
  const folder = atBase(base)
  return {
    files: [{ status: 'A', path: LOTS }],
    contents: { ...folder.contents, [LOTS]: { before: null, after: sql } },
    modes,
    overrides: folder.overrides,
  }
}

test(
  'E1: an additive migration alone has no level 1 gate and asks for the security pass at the head',
  ADDITIVE,
  async () => {
    const io = mergeIo({ ...shardMigration(LOTS_SQL), issueComments: [PASS] })
    const out = await runMerge(io)
    assert.doesNotMatch(out, LEVEL_1)
    assert.match(out, SECURITY_MISSING)
    assert.ok(!merges(io), out)
  },
)

test(
  'E1: an additive migration with both passes at the head is merged by the App',
  ADDITIVE,
  async () => {
    const io = mergeIo({ ...shardMigration(LOTS_SQL), issueComments: [PASS, SECURITY_PASS] })
    const out = await runMerge(io)
    assert.doesNotMatch(out, LEVEL_1)
    assert.ok(merges(io), out)
  },
)

test(
  'E3: a migration of a .d1 folder that is not additive keeps "lo fusiona la persona"',
  ADDITIVE,
  async () => {
    for (const sql of ["UPDATE companies SET name = 'x';", 'DROP TABLE companies;']) {
      const io = mergeIo({ ...shardMigration(sql), issueComments: [PASS, SECURITY_PASS] })
      const out = await runMerge(io)
      assert.match(out, LEVEL_1, sql)
      assert.ok(out.includes(LOTS), out)
      assert.ok(!merges(io), out)
    }
  },
)

test(
  'S6: the additive migration as a symlink at the head keeps "lo fusiona la persona"',
  ADDITIVE,
  async () => {
    const diff = shardMigration(LOTS_SQL, { modes: { [LOTS]: '120000' } })
    const io = mergeIo({ ...diff, issueComments: [PASS, SECURITY_PASS] })
    const out = await runMerge(io)
    assert.match(out, LEVEL_1)
    assert.ok(!merges(io), out)
  },
)

test(
  'S7: when the folder at the merge base cannot be read, the migration is the person`s',
  ADDITIVE,
  async () => {
    const diff = shardMigration(LOTS_SQL, { base: new Error('fatal: not a tree object') })
    const io = mergeIo({ ...diff, issueComments: [PASS, SECURITY_PASS] })
    const out = await runMerge(io)
    assert.match(out, LEVEL_1)
    assert.ok(!merges(io), out)
  },
)
