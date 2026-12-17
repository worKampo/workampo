import assert from 'node:assert/strict'
import { test } from 'node:test'

// Ticket #505, the migrations table and the order: the analyzer runs wrangler's query, so the
// table is wrangler's, one row is written per added migration (counted when the statement is
// prepared, whatever the data), SQLite's own `sqlite_` tables are not written, an added migration
// numbered below the base's latest does not run last, and a file name is quoted as wrangler does.

const ANALYZER = new URL('./critical-paths-additive.mjs', import.meta.url).href
const SHARD = 'packages/db/migrations/shard.d1'
const shard = (name, text) => ({ path: `${SHARD}/${name}`, text })

const BASE = [
  shard('0000_companies.sql', 'CREATE TABLE companies (id TEXT PRIMARY KEY, name TEXT);'),
]

async function verdict({ base = BASE, added }) {
  const { areAdditiveMigrations } = await import(ANALYZER)
  return areAdditiveMigrations({ base, added })
}

test('ledger: a second insert into the migrations table, by data or not, is not additive', async () => {
  for (const text of [
    "CREATE TABLE lots (id TEXT PRIMARY KEY); INSERT INTO d1_migrations (name) SELECT '0009_later.sql' FROM companies WHERE id = 'x';",
    "CREATE TABLE lots (id TEXT PRIMARY KEY); INSERT INTO d1_migrations (name) VALUES ('0009_later.sql');",
  ])
    assert.equal(await verdict({ added: [shard('0001_x.sql', text)] }), false, text)
})

test("sqlite_ tables: a normal additive migration passes with wrangler's table, writing into one does not", async () => {
  const fine = [
    'CREATE TABLE lots (id TEXT PRIMARY KEY); ALTER TABLE companies ADD COLUMN k TEXT; CREATE INDEX i ON companies (name);',
    'CREATE TABLE seq (id INTEGER PRIMARY KEY AUTOINCREMENT, v TEXT);',
  ]
  for (const text of fine)
    assert.equal(await verdict({ added: [shard('0001_x.sql', text)] }), true, text)
  const text =
    "CREATE TABLE seq (id INTEGER PRIMARY KEY AUTOINCREMENT); INSERT INTO sqlite_sequence (name, seq) VALUES ('seq', 9);"
  assert.equal(await verdict({ added: [shard('0001_x.sql', text)] }), false, text)
})

test('order: an added number not above every base number is not additive', async () => {
  const base = [
    ...BASE,
    shard('0001_b.sql', 'CREATE TABLE b (id TEXT PRIMARY KEY);'),
    shard('0002_c.sql', 'ALTER TABLE b RENAME TO c;'),
  ]
  for (const name of ['0001_x.sql', '0002_x.sql', '0000_x.sql', 'x.sql'])
    assert.equal(
      await verdict({
        base,
        added: [shard(name, 'CREATE TABLE IF NOT EXISTS b (id TEXT);')],
      }),
      false,
      name,
    )
  assert.equal(
    await verdict({
      base,
      added: [shard('0003_x.sql', 'CREATE TABLE d (id TEXT PRIMARY KEY);')],
    }),
    true,
  )
})

test('name: a file name with a quote is quoted as wrangler does', async () => {
  const added = [shard("0001_it's.sql", 'CREATE TABLE lots (id TEXT PRIMARY KEY);')]
  assert.equal(await verdict({ added }), true)
})

test("ledger: a migration whose own insert is hidden behind wrangler's is not additive", async () => {
  const own =
    "INSERT INTO d1_migrations (name) SELECT '0001_x.sql' UNION ALL SELECT '0009_later.sql' FROM companies WHERE id = 'x';\n/* open"
  for (const text of [own, `CREATE TABLE lots (id TEXT PRIMARY KEY);\n${own}`])
    assert.equal(await verdict({ added: [shard('0001_x.sql', text)] }), false, text)
  const plain = "INSERT INTO d1_migrations (name) VALUES ('0001_x.sql');"
  assert.equal(await verdict({ added: [shard('0001_x.sql', plain)] }), false)
})

test('ledger: ordinary migrations pass, alone and in a row; a tail swallowed by a comment does not', async () => {
  const added = [
    shard('0001_a.sql', 'CREATE TABLE a (id TEXT PRIMARY KEY);'),
    shard('0002_b.sql', 'ALTER TABLE companies ADD COLUMN k TEXT;'),
  ]
  assert.equal(await verdict({ added }), true)
  assert.equal(await verdict({ added: [added[0]] }), true)
  const swallowed = [shard('0001_a.sql', 'CREATE TABLE a (id TEXT PRIMARY KEY);\n/* open')]
  assert.equal(await verdict({ added: swallowed }), false)
})

test('functions: a migration whose text calls CURRENT_TIMESTAMP is not additive', async () => {
  for (const text of [
    "CREATE TABLE lots (id TEXT PRIMARY KEY, at TEXT); INSERT INTO lots VALUES ('a', CURRENT_TIMESTAMP);",
    'SELECT CURRENT_TIMESTAMP;',
  ])
    assert.equal(await verdict({ added: [shard('0001_x.sql', text)] }), false, text)
})

test('names: case folds for ASCII only, so a foreign key to a table differing in a non-ASCII letter is judged on its own key', async () => {
  const base = [
    shard('0000_a.sql', 'CREATE TABLE "Äa" (x TEXT); CREATE TABLE "äa" (id TEXT PRIMARY KEY);'),
  ]
  const fk = (table) => [
    shard(
      '0001_x.sql',
      `CREATE TABLE lots (a TEXT REFERENCES "${table}"${table === 'äa' ? '(id)' : ''});`,
    ),
  ]
  assert.equal(await verdict({ base, added: fk('Äa') }), false)
  assert.equal(await verdict({ base, added: fk('äa') }), true)
})

test('defaults: an added column default is absent, NULL or a plain literal as SQLite reports it', async () => {
  const add = (column) => [shard('0001_x.sql', `ALTER TABLE companies ADD COLUMN ${column};`)]
  for (const column of [
    'k INTEGER NOT NULL DEFAULT (1+1)',
    'k INTEGER DEFAULT (1+1)',
    'k INTEGER DEFAULT TRUE',
    'k TEXT DEFAULT CURRENT_TIMESTAMP',
    'k TEXT REFERENCES companies(id) DEFAULT 1',
    "k TEXT REFERENCES companies(id) DEFAULT 'x'",
  ])
    assert.equal(await verdict({ added: add(column) }), false, column)
  for (const column of [
    'k INTEGER NOT NULL DEFAULT 0',
    'k INTEGER DEFAULT -1',
    'k REAL DEFAULT 1.5',
    "k TEXT DEFAULT 'x'",
    "k BLOB DEFAULT X'0A'",
    'k TEXT DEFAULT NULL',
    'k TEXT REFERENCES companies(id) DEFAULT NULL',
    'k TEXT REFERENCES companies(id)',
  ])
    assert.equal(await verdict({ added: add(column) }), true, column)
})
