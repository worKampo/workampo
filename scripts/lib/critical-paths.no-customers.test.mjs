import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { criticalFiles, parseCriticalPaths } from './critical-paths.mjs'

// Ticket #501, E2 to E5 at library level: in the no-customers mode an entry of level 1 that carries a
// tag counts at level 2: `no-customers: level 2` always, `no-customers: level 2 if additive` only
// for an additive piece of a migration (an added .sql of CREATE TABLE, CREATE INDEX and ALTER TABLE
// ADD only, or drizzle's meta/*.json). Everything else stays level 1, and with the mode off or not
// given nothing changes.
//
// T1 of #501: a test that only passes once T2 lands wraps its assertions in assert.throws; T2
// replaces the wrap with its body. A test that already passes today is written plain.

const TEXT = [
  '# Critical paths',
  '',
  '## Level 1',
  '',
  '- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema and data migrations',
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

// A migration added by the PR: it does not exist at the merge base.
const added = (name, sql) => ({ file: `${MIG}/${name}`, before: null, after: sql })

// The critical files of a set of changes `{ file, before, after }`.
function classify(changes, noCustomers) {
  const sides = new Map(changes.map(({ file, before, after }) => [file, { before, after }]))
  const options = { files: [...sides.keys()], paths: PATHS, contentOf: (file) => sides.get(file) }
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

// T1 of #501: flips in T2 (replace assert.throws with its body)
const flipsInT2 = (body) => assert.throws(body, assert.AssertionError)

test('parseCriticalPaths: a tagged line carries noCustomers, the tag right after the glob', () => {
  flipsInT2(() => {
    assert.deepEqual(PATHS, [
      { glob: 'packages/db/migrations/**', level: 1, noCustomers: 'level 2 if additive' },
      { glob: 'apps/api/src/index.ts', level: 1, noCustomers: 'level 2' },
      { glob: 'modules/_core/src/server/use-cases/access/**', level: 1 },
      { glob: 'scripts/deploy/**', level: 2 },
    ])
  })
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
    '- `b/**` `no-customers: level 2 if additive but` - extra words',
    '- `c/**` `something else` - not a tag',
    '- `d/**` `No-Customers: level 2` - wrong case',
    '- `e/**` - the tag only in the reason: `no-customers: level 2`',
    '- `f/**` `no-customers:` - empty',
    '- `g/**` `no-customers: level 2` `no-customers: level 2 if additive` - second tag after the first',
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
  flipsInT2(() => {
    const [entry] = parseCriticalPaths('## Level 2\n- `x/**` `no-customers: level 2` - r\n')
    assert.deepEqual(entry, { glob: 'x/**', level: 2, noCustomers: 'level 2' })
  })
})

test('docs/procedures/critical-paths.md tags apps/api/src/index.ts and packages/db/migrations/**', () => {
  flipsInT2(() => {
    const doc = readFileSync(
      new URL('../../docs/procedures/critical-paths.md', import.meta.url),
      'utf8',
    )
    const entries = parseCriticalPaths(doc)
    const tag = (glob) => entries.find((entry) => entry.glob === glob)
    assert.equal(tag('apps/api/src/index.ts')?.noCustomers, 'level 2')
    assert.equal(tag('packages/db/migrations/**')?.noCustomers, 'level 2 if additive')
    assert.equal(tag('apps/api/src/index.ts')?.level, 1)
    assert.equal(tag('packages/db/migrations/**')?.level, 1)
    // The rest of level 1 is not tagged: the access folder stays whole at level 1.
    assert.ok(!('noCustomers' in (tag('modules/_core/src/server/use-cases/access/**') ?? {})))
  })
})

test('E2: a drizzle migration (CREATE TABLE, CREATE INDEX, statement-breakpoint) with its snapshot and journal is level 2 in the mode', () => {
  flipsInT2(() => {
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
    const result = classify([sql, snapshot, journal], true)
    assert.deepEqual(result.level1, [])
    assert.deepEqual(result.level2, [sql.file, snapshot.file, journal.file])
  })
})

test('E2: each additive statement alone, in any case and with any quoting, is level 2 in the mode', () => {
  flipsInT2(() => {
    const additive = [
      'create table if not exists a (id text);',
      'CREATE TABLE "main"."a" ("id" text);',
      'CREATE TABLE [a] ([id] text)',
      'CREATE INDEX a_idx ON a (b);',
      'CREATE UNIQUE INDEX IF NOT EXISTS `main`.`a_idx` ON `a` (`b`, `c`);',
      'ALTER TABLE a ADD COLUMN b text;',
      'ALTER TABLE a ADD b text;',
      'alter table `a` add column `b` integer DEFAULT 0 NOT NULL;',
      'ALTER TABLE main.a ADD COLUMN "b" text REFERENCES c(id);',
      '-- a note\nCREATE TABLE a (id text); /* another */\n\nALTER TABLE a ADD b text;',
      "CREATE TABLE `a` (`b` text DEFAULT 'x; DROP TABLE a' NOT NULL);",
      "ALTER TABLE a ADD COLUMN b text DEFAULT ';';",
    ]
    for (const sql of additive) {
      const change = added('0010_x.sql', sql)
      assert.deepEqual(classify([change], true), { level1: [], level2: [change.file] }, sql)
    }
  })
})

test('E4: apps/api/src/index.ts tagged level 2 is level 2 in the mode, whatever the change', () => {
  flipsInT2(() => {
    const change = { file: INDEX, before: 'export const a = 1\n', after: 'export const a = 2\n' }
    assert.deepEqual(classify([change], true), { level1: [], level2: [INDEX] })
  })
})

test('E3: a migration that is not additive stays level 1 in the mode', () => {
  const notAdditive = {
    'DROP COLUMN': 'ALTER TABLE a DROP COLUMN b;',
    'DROP TABLE': 'DROP TABLE a;',
    'DROP INDEX': 'DROP INDEX a_idx;',
    RENAME: 'ALTER TABLE a RENAME TO b;',
    'RENAME COLUMN': 'ALTER TABLE a RENAME COLUMN b TO c;',
    UPDATE: "UPDATE a SET b = 'x';",
    INSERT: "INSERT INTO a (b) VALUES ('x');",
    DELETE: 'DELETE FROM a;',
    'CREATE TABLE AS SELECT': 'CREATE TABLE b AS SELECT * FROM a;',
    TRIGGER: 'CREATE TRIGGER t AFTER INSERT ON a BEGIN DELETE FROM b; END;',
    VIEW: 'CREATE VIEW v AS SELECT 1;',
    PRAGMA: 'PRAGMA foreign_keys = OFF;',
    'ADD without a name': 'ALTER TABLE a ADD;',
    'an unclosed quote': "CREATE TABLE a (b text DEFAULT 'x);",
    'an unclosed identifier quote': 'CREATE TABLE `a (b text);',
    'an unclosed comment': 'CREATE TABLE a (b text); /* never closed',
    'a statement after a quoted ;': "CREATE TABLE a (b text DEFAULT ';'); DROP TABLE a;",
    'a statement after a quoted --': "CREATE TABLE a (b text DEFAULT '--'); DROP TABLE a;",
    'a statement after a comment': 'CREATE TABLE a (b text); -- ok\nDROP TABLE a;',
    'a drop hidden in a block comment is not hidden':
      'CREATE TABLE a (b text); /* x */ DROP TABLE a;',
  }
  for (const [label, sql] of Object.entries(notAdditive)) {
    const change = added('0010_x.sql', sql)
    assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] }, label)
  }
})

test('E3: one non-additive statement makes the whole file level 1 in the mode', () => {
  const change = added(
    '0010_mixed.sql',
    'CREATE TABLE a (id text);\n--> statement-breakpoint\nUPDATE a SET id = 1;\n',
  )
  assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] })
})

test('E3: a .sql file that existed before stays level 1 in the mode, edited, renamed or deleted', () => {
  const edited = {
    file: `${MIG}/0001_old.sql`,
    before: 'CREATE TABLE a (id text);',
    after: 'CREATE TABLE a (id text);\nALTER TABLE a ADD b text;',
  }
  const deleted = { file: `${MIG}/0002_gone.sql`, before: 'CREATE TABLE b (id text);', after: null }
  assert.deepEqual(classify([edited, deleted], true), {
    level1: [edited.file, deleted.file],
    level2: [],
  })
  // A rename is its old path (deleted) and its new one (added).
  const renamedFrom = {
    file: `${MIG}/0003_a.sql`,
    before: 'CREATE TABLE c (id text);',
    after: null,
  }
  assert.deepEqual(classify([renamedFrom], true), { level1: [renamedFrom.file], level2: [] })
})

test('E3: other files under the migrations stay level 1 in the mode', () => {
  const others = [
    { file: `${MIG}/notes.txt`, before: null, after: 'CREATE TABLE a (id text);' },
    { file: `${MIG}/seed.mjs`, before: null, after: 'export const a = 1\n' },
    { file: `${MIG}/0009.json`, before: null, after: '{"a":1}' },
    { file: `${MIG}/metadata/x.json`, before: null, after: '{"a":1}' },
  ]
  for (const change of others)
    assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] }, change.file)
})

test('E3: a file level 1 with no tag stays level 1 in the mode', () => {
  const change = { file: ACCESS, before: 'export const a = 1\n', after: 'export const a = 2\n' }
  assert.deepEqual(classify([change], true), { level1: [ACCESS], level2: [] })
})

test('E3: one file of each kind in a diff go to their own level in the mode', () => {
  flipsInT2(() => {
    const additive = added('0011_ok.sql', 'ALTER TABLE a ADD b text;')
    const drop = added('0012_drop.sql', 'ALTER TABLE a DROP COLUMN b;')
    const index = { file: INDEX, before: 'export const a = 1\n', after: 'export const a = 2\n' }
    const access = { file: ACCESS, before: 'export const a = 1\n', after: 'export const a = 2\n' }
    const deploy = {
      file: 'scripts/deploy/run.mjs',
      before: 'export const a = 1\n',
      after: 'export const a = 2\n',
    }
    assert.deepEqual(classify([additive, drop, index, access, deploy], true), {
      level1: [drop.file, ACCESS],
      level2: [additive.file, INDEX, deploy.file],
    })
  })
})

test('E5: with the mode off or not given, every file of E2 and E4 is level 1', () => {
  const sql = added('0009_foo.sql', DRIZZLE)
  const snapshot = {
    file: `${MIG}/meta/0009_snapshot.json`,
    before: null,
    after: '{"version":"6"}',
  }
  const journal = {
    file: `${MIG}/meta/_journal.json`,
    before: '{"entries":[]}',
    after: '{"entries":[1]}',
  }
  const index = { file: INDEX, before: 'export const a = 1\n', after: 'export const a = 2\n' }
  const changes = [sql, snapshot, journal, index]
  for (const noCustomers of [undefined, false])
    assert.deepEqual(
      classify(changes, noCustomers),
      { level1: changes.map(({ file }) => file), level2: [] },
      String(noCustomers),
    )
})

test('E5: only true turns the mode on', () => {
  const index = { file: INDEX, before: 'export const a = 1\n', after: 'export const a = 2\n' }
  for (const noCustomers of ['true', 1, null, 'yes'])
    assert.deepEqual(
      classify([index], noCustomers),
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

// An entry that also matches an untagged level 1 glob keeps level 1: the strictest wins.
const OVERLAP = parseCriticalPaths(
  [
    '## Level 1',
    '- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema',
    '- `packages/db/migrations/global.d1/**` - the global database',
    '- `apps/api/src/index.ts` `no-customers: level 2` - composes the API',
    '- `apps/api/src/**` - the API',
    '',
  ].join('\n'),
)

function classifyWith({ paths, changes, noCustomers }) {
  const sides = new Map(changes.map(({ file, before, after }) => [file, { before, after }]))
  return criticalFiles({
    files: [...sides.keys()],
    paths,
    contentOf: (file) => sides.get(file),
    noCustomers,
  })
}

test('E3: a file that matches a tagged entry and an untagged level 1 glob stays level 1 in the mode', () => {
  const migration = {
    file: `${MIG}/global.d1/0001_x.sql`,
    before: null,
    after: 'ALTER TABLE a ADD b text;',
  }
  const index = { file: INDEX, before: 'export const a = 1\n', after: 'export const a = 2\n' }
  assert.deepEqual(
    classifyWith({ paths: OVERLAP, changes: [migration, index], noCustomers: true }),
    {
      level1: [migration.file, INDEX],
      level2: [],
    },
  )
  // A tagged-only file of the same list still goes to level 2.
  flipsInT2(() => {
    const plain = added('0012_x.sql', 'ALTER TABLE a ADD b text;')
    assert.deepEqual(classifyWith({ paths: OVERLAP, changes: [plain], noCustomers: true }), {
      level1: [],
      level2: [plain.file],
    })
  })
})

test('E4: the stem widening of the tagged index.ts entry counts at level 2 in the mode, like the entry', () => {
  flipsInT2(() => {
    const files = ['apps/api/src/index.tsx', 'apps/api/src/index/index.ts', INDEX]
    const changes = files.map((file) => ({
      file,
      before: 'export const a = 1\n',
      after: 'export const a = 2\n',
    }))
    assert.deepEqual(classify(changes, true), { level1: [], level2: files })
  })
})

test('E5: the stem widening of index.ts is level 1 with the mode off', () => {
  const files = ['apps/api/src/index.tsx', 'apps/api/src/index/index.ts']
  const changes = files.map((file) => ({
    file,
    before: 'export const a = 1\n',
    after: 'export const a = 2\n',
  }))
  assert.deepEqual(classify(changes, false), { level1: files, level2: [] })
})
