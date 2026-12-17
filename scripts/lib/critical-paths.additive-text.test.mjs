import assert from 'node:assert/strict'
import { test } from 'node:test'

// Ticket #505, S3: the text SQLite analyses must be the one D1 runs. The analyzer runs exactly
// wrangler's query (the migration, a newline, then its `INSERT INTO d1_migrations (name) values
// ('<file name>');`) and needs that row written once per added migration and nothing else written to
// d1_migrations: a tail swallowed by a comment or an open quote, or a last statement without its
// semicolon, is not additive. Wrangler's transaction words and a control character (NUL among them)
// are not additive either. The odd forms the security passes of ticket #501 found against its text
// reading are here, each judged by what SQLite does with it.
//
// T1 of #505: every test is `todo` until the analyzer lands (T2).

const ANALYZER = new URL('./critical-paths-additive.mjs', import.meta.url).href
const SHARD = 'packages/db/migrations/shard.d1'
const TODO = { todo: 'T2 of #505: the analyzer' }
const shard = (name, text) => ({ path: `${SHARD}/${name}`, text })

const BASE = [
  shard(
    '0000_companies.sql',
    'CREATE TABLE companies (id TEXT PRIMARY KEY NOT NULL, slug TEXT NOT NULL, name TEXT);\n',
  ),
]

async function verdict({ base = BASE, added }) {
  const { areAdditiveMigrations } = await import(ANALYZER)
  return areAdditiveMigrations({ base, added })
}

async function assertEach(texts, expected) {
  for (const text of texts)
    assert.equal(
      await verdict({ added: [shard('0001_x.sql', text)] }),
      expected,
      JSON.stringify(text),
    )
}

test(
  'S3: BEGIN TRANSACTION or COMMIT anywhere in the text, any case, even in a comment or a quote, is not additive',
  TODO,
  async () => {
    await assertEach(
      [
        'BEGIN TRANSACTION;\nCREATE TABLE notes (id TEXT PRIMARY KEY);\nCOMMIT;',
        '-- BEGIN TRANSACTION;\nCREATE TABLE notes (id TEXT PRIMARY KEY);',
        'create table notes (id text); -- begin transaction',
        'CREATE TABLE notes (id TEXT); /* Commit */',
        "CREATE TABLE notes (b text DEFAULT 'commit');",
        '-- BEGIN TRANSACTION;\nCREATE TABLE notes (id TEXT PRIMARY KEY);\n/* *COMMIT;/ DELETE FROM companies; /* */',
      ],
      false,
    )
  },
)

test(
  'S3: a NUL or another control character other than tab, LF and CR is not additive',
  TODO,
  async () => {
    await assertEach(
      [
        'CREATE TABLE notes (a text);\0DELETE FROM companies;',
        "CREATE TABLE notes (a text DEFAULT 'a\0b');",
        'CREATE TABLE notes (a text);\x0bDELETE FROM companies;',
        'CREATE TABLE notes (a text);\x0c',
        'CREATE TABLE notes (a text);\x01',
        'CREATE TABLE notes (a\x1btext);',
      ],
      false,
    )
  },
)

test(
  'S3: an open block comment or quote at the end that swallows wrangler insert is not additive',
  TODO,
  async () => {
    await assertEach(
      [
        'CREATE TABLE notes (id TEXT); /* never closed',
        'CREATE TABLE notes (id TEXT); /*',
        "CREATE TABLE notes (id TEXT); SELECT '",
        'CREATE TABLE notes (id TEXT); SELECT "',
        'CREATE TABLE notes (id TEXT); SELECT `',
        'CREATE TABLE notes (id TEXT); SELECT [',
        "CREATE TABLE notes (b text DEFAULT 'x);",
      ],
      false,
    )
  },
)

test(
  'S3: a last statement without its semicolon runs into wrangler insert: not additive',
  TODO,
  async () => {
    await assertEach(
      ['CREATE INDEX i ON companies (name ASC, slug)', 'CREATE TABLE notes (id TEXT)'],
      false,
    )
  },
)

test('S3: a migration that writes to d1_migrations itself is not additive', TODO, async () => {
  await assertEach(
    [
      "CREATE TABLE notes (id TEXT); INSERT INTO d1_migrations (name) VALUES ('0009_other.sql');",
      "CREATE TABLE notes (id TEXT); INSERT INTO d1_migrations (name) VALUES ('0001_x.sql');",
      'DELETE FROM d1_migrations;',
      "UPDATE d1_migrations SET name = 'x';",
      'DROP TABLE d1_migrations;',
    ],
    false,
  )
})

test(
  'S3: a statement after a quoted ; or --, or after a comment, is run and judged',
  TODO,
  async () => {
    await assertEach(
      [
        "CREATE TABLE notes (b text DEFAULT ';'); DROP TABLE companies;",
        "CREATE TABLE notes (b text DEFAULT '--'); DROP TABLE companies;",
        'CREATE TABLE notes (b text); -- ok\nDROP TABLE companies;',
        'CREATE TABLE notes (b text); /* x */ DELETE FROM companies;',
        'CREATE TABLE notes (b text);--> statement-breakpoint\nUPDATE companies SET name = 1;',
      ],
      false,
    )
  },
)

test('S3: parameter prefixes ($, @, :, ?, #) outside quotes are not additive', TODO, async () => {
  await assertEach(
    [
      "CREATE TABLE x (a DEFAULT $a(')); DELETE FROM companies; --');",
      "CREATE TABLE x (a DEFAULT @a(')); DELETE FROM companies; --');",
      "CREATE TABLE x (a DEFAULT :a(')); DELETE FROM companies; --');",
      'CREATE TABLE x (a DEFAULT ?);',
      'CREATE TABLE x (a DEFAULT ?1);',
      'CREATE TABLE x (a#b text);',
      "INSERT INTO companies (id, slug) VALUES (?, 'x');",
    ],
    false,
  )
})

test('S3: those characters inside quotes are plain text: additive', TODO, async () => {
  await assertEach(
    [
      "CREATE TABLE x (a text DEFAULT '$a:b#c?@');",
      "CREATE TABLE `x` (`b` text DEFAULT 'x; DROP TABLE companies' NOT NULL);",
      "CREATE TABLE x (b text DEFAULT '/* not a comment');",
      'CREATE TABLE "x -- y" (id TEXT);',
    ],
    true,
  )
})

test(
  'S3: an added migration judged with its own file name: two added files each write their own row',
  TODO,
  async () => {
    const added = [
      shard('0001_a.sql', 'CREATE TABLE a (id TEXT PRIMARY KEY);'),
      shard('0002_b.sql', 'CREATE TABLE b (id TEXT PRIMARY KEY);'),
    ]
    assert.equal(await verdict({ added }), true)
    // The second one also writes a row of its own choosing: not one row per migration.
    const stolen = [
      added[0],
      shard(
        '0002_b.sql',
        "CREATE TABLE b (id TEXT); INSERT INTO d1_migrations (name) VALUES ('0003_c.sql');",
      ),
    ]
    assert.equal(await verdict({ added: stolen }), false)
  },
)
