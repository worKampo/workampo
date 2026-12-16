import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criticalFiles, parseCriticalPaths } from './critical-paths.mjs'
import { isAdditivePiece } from './critical-paths-sql.mjs'

// Ticket #501: what makes an added migration .sql not additive in the no-customers mode (so level 1)
// beyond its statements: a unique index on an existing table, wrangler's transaction words, a
// parameter prefix or control character outside quotes, and a file with no statement.

const PATHS = parseCriticalPaths(
  '## Level 1\n- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema\n',
)
const MIG = 'packages/db/migrations'

const added = (name, sql) => ({ file: `${MIG}/${name}`, before: null, after: sql })

function classify(changes, noCustomers) {
  const sides = new Map(
    changes.map(({ file, before, after, mode = after == null ? null : '100644' }) => [
      file,
      { before, after, mode },
    ]),
  )
  return criticalFiles({
    files: [...sides.keys()],
    paths: PATHS,
    contentOf: (file) => sides.get(file),
    noCustomers,
  })
}

test('E3: a unique index on a table the file does not create is level 1 in the mode', () => {
  const sqls = [
    "CREATE UNIQUE INDEX uq_x ON core_assignments (role_key) WHERE role_key = 'owner';",
    'CREATE UNIQUE INDEX uq_y ON core_sessions ((1));',
    'CREATE TABLE notes (id TEXT); CREATE UNIQUE INDEX i ON other (slug);',
    'CREATE TABLE temp.notes (id TEXT); CREATE UNIQUE INDEX i ON notes (slug);',
  ]
  for (const sql of sqls) {
    const change = added('0010_x.sql', sql)
    assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] }, sql)
  }
})

test('E2: a unique index on a table the same file creates stays level 2, any case and quoting', () => {
  const sqls = [
    'CREATE TABLE notes (id TEXT PRIMARY KEY, slug TEXT); CREATE UNIQUE INDEX notes_slug ON notes (slug);',
    'CREATE TABLE "Notes" (id TEXT); CREATE UNIQUE INDEX i ON main.`NOTES` (id);',
    'CREATE TABLE main.[notes] (id TEXT); CREATE UNIQUE INDEX i ON notes (id);',
    'CREATE TABLE a (id TEXT); CREATE INDEX i ON core_sessions (id);',
  ]
  for (const sql of sqls) {
    const change = added('0010_x.sql', sql)
    assert.deepEqual(classify([change], true), { level1: [], level2: [change.file] }, sql)
  }
})

test('E3: BEGIN TRANSACTION or COMMIT anywhere in the text is level 1 in the mode', () => {
  const sqls = [
    '-- BEGIN TRANSACTION;\nCREATE TABLE notes (id TEXT PRIMARY KEY);\n/* *COMMIT;/ DELETE FROM core_sessions; /* */',
    "CREATE TABLE a (b text DEFAULT 'commit');",
    'create table a (id text); -- begin transaction',
  ]
  for (const sql of sqls) {
    const change = added('0010_x.sql', sql)
    assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] }, sql)
  }
})

test('E3: parameter prefixes and control characters outside quotes are level 1 in the mode', () => {
  const sqls = [
    "CREATE TABLE x (a DEFAULT $a(')); DELETE FROM t; --');",
    "CREATE TABLE x (a DEFAULT @a(')); DELETE FROM t; --');",
    "CREATE TABLE x (a DEFAULT :a(')); DELETE FROM t; --');",
    'CREATE TABLE x (a DEFAULT ?); ',
    'CREATE TABLE x (a#b text);',
    'CREATE TABLE x (a text);\0DELETE FROM t;',
    "CREATE TABLE x (a text DEFAULT 'a\0b');",
    'CREATE TABLE x (a text);\x0bDELETE FROM t;',
  ]
  for (const sql of sqls) {
    const change = added('0010_x.sql', sql)
    assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] }, sql)
  }
  // Inside quotes they are plain text.
  const quoted = added('0011_q.sql', "CREATE TABLE x (a text DEFAULT '$a:b#c?@');")
  assert.deepEqual(classify([quoted], true), {
    level1: [],
    level2: [quoted.file],
  })
})

test('E3: an empty file or one of only comments and spacing is not an additive piece', () => {
  // criticalFiles does not count such a file at all (a comment-only change); the piece check
  // must still refuse it when asked.
  for (const sql of ['', '  \n', '-- nothing\n', '/* nothing */', ';', '-- a\n;\n/* b */;']) {
    const sides = { before: null, after: sql }
    assert.equal(
      isAdditivePiece({ file: `${MIG}/0010_x.sql`, sides, deletedSql: false }),
      false,
      sql,
    )
  }
  const change = added('0010_x.sql', ';')
  assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] })
})

test('E3: only a regular file in git can be an additive piece: a link, a submodule or no mode is level 1', () => {
  const ADD = 'CREATE TABLE `foo` (`id` text);'
  const piece = (file, after) => (mode) => ({ ...added(file, after), mode })
  for (const mode of ['120000', '160000', '040000', '100664', '']) {
    for (const change of [
      piece('0010_x.sql', ADD)(mode),
      piece('meta/0010_snapshot.json', '{}')(mode),
    ]) {
      assert.deepEqual(classify([change], true), { level1: [change.file], level2: [] }, mode)
    }
  }
  // No answer about the mode is no: the side does not carry one at all.
  const sides = { before: null, after: ADD }
  assert.equal(isAdditivePiece({ file: `${MIG}/0010_x.sql`, sides, deletedSql: false }), false)
  for (const mode of ['100644', '100755']) {
    const change = piece('0010_x.sql', ADD)(mode)
    assert.deepEqual(classify([change], true), { level1: [], level2: [change.file] }, mode)
  }
})
