import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { criticalFiles, parseCriticalPaths } from './critical-paths.mjs'

// Ticket #501, E2 to E5 at library level: in the no-customers mode an entry of level 1 that carries
// the `no-customers: level 2` tag counts at level 2. Everything else stays level 1, migrations
// included, and with the mode off or not given nothing changes.

const TEXT = [
  '# Critical paths',
  '',
  '## Level 1',
  '',
  '- `packages/db/migrations/**` - schema and data migrations',
  '- `apps/api/src/index.ts` `no-customers: level 2` - composes the API',
  '- `modules/_core/src/server/use-cases/access/**` - the session',
  '',
  '## Level 2',
  '',
  '- `scripts/deploy/**` - deploys',
  '',
].join('\n')

const PATHS = parseCriticalPaths(TEXT)
const MIG = 'packages/db/migrations'
const INDEX = 'apps/api/src/index.ts'
const ACCESS = 'modules/_core/src/server/use-cases/access/session.ts'

const edit = (file) => ({ file, before: 'export const a = 1\n', after: 'export const a = 2\n' })
// A migration added by the PR: it does not exist at the merge base.
const added = (name, sql) => ({ file: `${MIG}/${name}`, before: null, after: sql })

// The critical files of a set of changes `{ file, before, after }`.
function classify(changes, noCustomers) {
  return classifyWith({ changes, noCustomers, paths: PATHS })
}

function classifyWith({ changes, noCustomers, paths }) {
  const sides = new Map(changes.map(({ file, before, after }) => [file, { before, after }]))
  const options = { files: [...sides.keys()], paths, contentOf: (file) => sides.get(file) }
  return criticalFiles(noCustomers === undefined ? options : { ...options, noCustomers })
}

const DRIZZLE = [
  'CREATE TABLE `foo` (',
  '\t`id` text PRIMARY KEY NOT NULL,',
  "\t`name` text DEFAULT 'a' NOT NULL",
  ');',
  '--> statement-breakpoint',
  'CREATE UNIQUE INDEX `foo_name_idx` ON `foo` (`name`);',
  '',
].join('\n')

test('parseCriticalPaths: a tagged line carries noCustomers, the tag right after the glob', () => {
  assert.deepEqual(PATHS, [
    { glob: 'packages/db/migrations/**', level: 1 },
    { glob: 'apps/api/src/index.ts', level: 1, noCustomers: 'level 2' },
    { glob: 'modules/_core/src/server/use-cases/access/**', level: 1 },
    { glob: 'scripts/deploy/**', level: 2 },
  ])
})

test('parseCriticalPaths: an untagged entry stays exactly { glob, level }', () => {
  const [untagged] = parseCriticalPaths('## Level 2\n- `scripts/deploy/**` - deploys\n')
  assert.deepEqual(untagged, { glob: 'scripts/deploy/**', level: 2 })
  assert.deepEqual(Object.keys(untagged), ['glob', 'level'])
})

test('parseCriticalPaths: a text that is not a tag in that place keeps the heading level and no key', () => {
  const text = [
    '## Level 1',
    '- `a/**` `no-customers: level 3` - unknown level',
    '- `b/**` `no-customers: level 2 if x` - a tag that does not exist',
    '- `c/**` `something else` - not a tag',
    '- `d/**` `No-Customers: level 2` - wrong case',
    '- `e/**` - the tag only in the reason: `no-customers: level 2`',
    '- `f/**` `no-customers:` - empty',
    '- `g/**` `no-customers: level 2` `no-customers: level 2` - second tag after the first',
    '',
  ].join('\n')
  const entries = parseCriticalPaths(text)
  assert.deepEqual(
    entries.map(({ glob, level }) => ({ glob, level })),
    ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => ({ glob: `${name}/**`, level: 1 })),
  )
  for (const entry of entries.filter(({ glob }) => glob !== 'g/**'))
    assert.ok(!('noCustomers' in entry), entry.glob)
})

test('parseCriticalPaths: a tagged line under Level 2 keeps its heading level', () => {
  const [entry] = parseCriticalPaths('## Level 2\n- `x/**` `no-customers: level 2` - r\n')
  assert.deepEqual(entry, { glob: 'x/**', level: 2, noCustomers: 'level 2' })
})

// Ticket #505 changes this test on purpose: T5 tags the migrations `level 2 if additive`.
test('docs/procedures/critical-paths.md tags apps/api/src/index.ts and packages/db/migrations/** (#505), no other entry', {
  todo: 'T5 of #505: the docs',
}, () => {
  const doc = readFileSync(
    new URL('../../docs/procedures/critical-paths.md', import.meta.url),
    'utf8',
  )
  const entries = parseCriticalPaths(doc)
  const tag = (glob) => entries.find((entry) => entry.glob === glob)
  assert.equal(tag('apps/api/src/index.ts')?.noCustomers, 'level 2')
  assert.equal(tag('apps/api/src/index.ts')?.level, 1)
  assert.equal(tag('packages/db/migrations/**')?.noCustomers, 'level 2 if additive')
  assert.equal(tag('packages/db/migrations/**')?.level, 1)
  assert.deepEqual(
    entries
      .filter((entry) => 'noCustomers' in entry)
      .map(({ glob }) => glob)
      .toSorted(),
    ['apps/api/src/index.ts', 'packages/db/migrations/**'],
  )
})

test('E2: a drizzle migration with its snapshot and journal stays level 1 in the mode', () => {
  const sql = added('0009_foo.sql', DRIZZLE)
  const snapshot = {
    file: `${MIG}/meta/0009_snapshot.json`,
    before: null,
    after: '{"version":"6","tables":{}}',
  }
  const journal = {
    file: `${MIG}/meta/_journal.json`,
    before: '{"version":"7","entries":[]}',
    after: '{"version":"7","entries":[{"idx":0,"tag":"0009_foo"}]}',
  }
  assert.deepEqual(classify([sql, snapshot, journal], true), {
    level1: [sql.file, snapshot.file, journal.file],
    level2: [],
  })
})

test('E3: any migration stays level 1 in the mode, creating a table or not', () => {
  for (const sql of ['CREATE TABLE a (id text);', 'ALTER TABLE a ADD b text;', 'DROP TABLE a;']) {
    const change = added('0010_x.sql', sql)
    assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] }, sql)
  }
})

test('E4: apps/api/src/index.ts tagged level 2 is level 2 in the mode, whatever the change', () => {
  assert.deepEqual(classify([edit(INDEX)], true), { level1: [], level2: [INDEX] })
})

test('E3: a file level 1 with no tag stays level 1 in the mode', () => {
  assert.deepEqual(classify([edit(ACCESS)], true), { level1: [ACCESS], level2: [] })
})

test('E3: one file of each kind in a diff go to their own level in the mode', () => {
  const migration = added('0011_ok.sql', 'ALTER TABLE a ADD b text;')
  const deploy = edit('scripts/deploy/run.mjs')
  assert.deepEqual(classify([migration, edit(INDEX), edit(ACCESS), deploy], true), {
    level1: [migration.file, ACCESS],
    level2: [INDEX, deploy.file],
  })
})

test('E5: with the mode off or not given, the tagged file is level 1', () => {
  for (const noCustomers of [undefined, false])
    assert.deepEqual(
      classify([edit(INDEX)], noCustomers),
      { level1: [INDEX], level2: [] },
      String(noCustomers),
    )
})

test('E5: only true turns the mode on', () => {
  for (const noCustomers of ['true', 1, null, 'yes'])
    assert.deepEqual(
      classify([edit(INDEX)], noCustomers),
      { level1: [INDEX], level2: [] },
      String(noCustomers),
    )
})

test('E5: a comment-only change under a tagged path does not count in either mode', () => {
  const change = {
    file: INDEX,
    before: 'export const a = 1\n',
    after: '// why\nexport const a = 1\n',
  }
  for (const noCustomers of [true, false, undefined])
    assert.deepEqual(
      classify([change], noCustomers),
      { level1: [], level2: [] },
      String(noCustomers),
    )
})

test('E3: a file that matches a tagged entry and an untagged level 1 glob stays level 1 in the mode', () => {
  const paths = parseCriticalPaths(
    [
      '## Level 1',
      '- `apps/api/src/index.ts` `no-customers: level 2` - composes the API',
      '- `apps/api/src/**` - the API',
      '',
    ].join('\n'),
  )
  assert.deepEqual(classifyWith({ changes: [edit(INDEX)], noCustomers: true, paths }), {
    level1: [INDEX],
    level2: [],
  })
})
