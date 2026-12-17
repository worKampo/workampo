import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

// Ticket #505, `areAdditiveMigrations` says no to what changes or puts a rule on what exists:
// E3 to E6 and the threats S1, S2, S4, S5, S7 and S8. Each case is judged by what SQLite does with
// it over the small base below (no rows), never by its text.

const ANALYZER = new URL('./critical-paths-additive.mjs', import.meta.url).href
const SHARD = 'packages/db/migrations/shard.d1'
const shard = (name, text) => ({ path: `${SHARD}/${name}`, text })

const BASE = [
  shard(
    '0000_companies.sql',
    'CREATE TABLE companies (id TEXT PRIMARY KEY NOT NULL, slug TEXT NOT NULL, name TEXT);\nCREATE UNIQUE INDEX uq_companies__slug ON companies (slug);\n',
  ),
  shard(
    '0001_others.sql',
    'CREATE TABLE plain (code TEXT, label TEXT);\nCREATE TABLE pairs (a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY (a, b));\n',
  ),
]

async function verdict({ base = BASE, added }) {
  const { areAdditiveMigrations } = await import(ANALYZER)
  return areAdditiveMigrations({ base, added })
}

async function assertNone(texts) {
  for (const text of texts)
    assert.equal(await verdict({ added: [shard('0002_x.sql', text)] }), false, text)
}

test('E3/S1: dropping or renaming a table, a column or an index is not additive', async () => {
  await assertNone([
    'DROP TABLE plain;',
    'DROP TABLE IF EXISTS plain;',
    'ALTER TABLE companies DROP COLUMN name;',
    'ALTER TABLE companies RENAME TO core_companies;',
    'ALTER TABLE companies RENAME COLUMN name TO title;',
    'ALTER TABLE companies RENAME name TO title;',
    'DROP INDEX uq_companies__slug;',
    'CREATE TABLE lots (id TEXT); DROP TABLE plain;',
  ])
})

test('E3/S1: writing rows into a table the migration does not create is not additive', async () => {
  await assertNone([
    "INSERT INTO companies (id, slug) VALUES ('c1', 'one');",
    "INSERT OR IGNORE INTO plain VALUES ('a', 'b');",
    "REPLACE INTO plain VALUES ('a', 'b');",
    "UPDATE companies SET name = 'x';",
    'DELETE FROM plain;',
    "CREATE TABLE lots (id TEXT PRIMARY KEY); INSERT INTO plain VALUES ('a', 'b');",
    'CREATE TABLE lots (id TEXT PRIMARY KEY);\n--> statement-breakpoint\nUPDATE companies SET name = NULL;',
  ])
})

test('S4: CREATE TABLE IF NOT EXISTS on an existing table and then writing into it is not additive', async () => {
  await assertNone([
    "CREATE TABLE IF NOT EXISTS companies (id TEXT PRIMARY KEY); INSERT INTO companies (id, slug) VALUES ('c', 'c');",
    "CREATE TABLE IF NOT EXISTS COMPANIES (id TEXT PRIMARY KEY); INSERT INTO \"Companies\" (id, slug) VALUES ('c', 'c');",
    "CREATE TABLE IF NOT EXISTS plain (code TEXT); INSERT INTO plain (code) VALUES ('x');",
  ])
})

test('E4/S2: a unique, partial or expression index on an existing table is not additive', async () => {
  await assertNone([
    'CREATE UNIQUE INDEX uq_companies__name ON companies (name);',
    'CREATE UNIQUE INDEX IF NOT EXISTS uq ON plain (code);',
    'CREATE INDEX i ON companies (name) WHERE name IS NOT NULL;',
    "CREATE UNIQUE INDEX uq_x ON companies (name) WHERE slug = 'owner';",
    'CREATE INDEX i ON companies (lower(name));',
    'CREATE INDEX i ON companies (json(name));',
    'CREATE UNIQUE INDEX uq_y ON companies ((1));',
    'CREATE INDEX i ON companies (name || slug);',
    'CREATE TABLE notes (id TEXT); CREATE UNIQUE INDEX i ON companies (name);',
    'CREATE TABLE IF NOT EXISTS companies (id TEXT, name TEXT); CREATE UNIQUE INDEX x ON companies (name);',
  ])
})

test('E4/S2: a trigger or a view is not additive, on an existing table or a new one', async () => {
  await assertNone([
    'CREATE TRIGGER t AFTER INSERT ON companies BEGIN DELETE FROM plain; END;',
    'CREATE TABLE lots (id TEXT); CREATE TRIGGER t AFTER INSERT ON lots BEGIN SELECT 1; END;',
    'CREATE VIEW v AS SELECT id FROM companies;',
    'CREATE VIEW IF NOT EXISTS v AS SELECT 1;',
  ])
})

test('E4/S2: an added column with CHECK, however written, is not additive', async () => {
  await assertNone([
    'ALTER TABLE companies ADD COLUMN k INTEGER CHECK (k > 0);',
    'ALTER TABLE companies ADD COLUMN k INTEGER CONSTRAINT k_positive CHECK (k > 0);',
    "ALTER TABLE companies ADD COLUMN z INTEGER CHECK (name NOT LIKE '%@other.example');",
    'ALTER TABLE companies ADD COLUMN k INTEGER /* a note */ CHECK /* another */ (k > 0);',
    'ALTER TABLE companies ADD COLUMN k INTEGER CONSTRAINT/**/k_positive\n--\nCHECK(k > 0);',
    'ALTER TABLE plain ADD COLUMN k INTEGER DEFAULT 1 NOT NULL CHECK (k IN (1, 2));',
  ])
})

test('E4/S2: a generated added column, virtual or stored, is not additive', async () => {
  await assertNone([
    'ALTER TABLE companies ADD COLUMN g TEXT GENERATED ALWAYS AS (upper(name)) VIRTUAL;',
    'ALTER TABLE companies ADD COLUMN g TEXT AS (name) VIRTUAL;',
    'ALTER TABLE companies ADD COLUMN g TEXT AS (json(name));',
    'ALTER TABLE companies ADD COLUMN g TEXT GENERATED ALWAYS AS (name) STORED;',
  ])
})

test('S2: an added column NOT NULL without a default is not additive, though the empty base lets it in', async () => {
  await assertNone([
    'ALTER TABLE companies ADD COLUMN r TEXT NOT NULL;',
    'ALTER TABLE plain ADD r INTEGER NOT NULL;',
  ])
})

test('S2: an added column NOT NULL whose default is NULL, any case, is not additive', async () => {
  await assertNone([
    'ALTER TABLE companies ADD COLUMN r TEXT NOT NULL DEFAULT NULL;',
    'ALTER TABLE plain ADD COLUMN r TEXT DEFAULT null NOT NULL;',
    'ALTER TABLE plain ADD COLUMN r TEXT DEFAULT (Null) NOT NULL;',
  ])
})

test('S3: an index, a column or a foreign key on d1_migrations is not additive', async () => {
  await assertNone([
    'CREATE INDEX i ON d1_migrations (applied_at);',
    'CREATE INDEX i ON "D1_Migrations" (name);',
    'ALTER TABLE d1_migrations ADD COLUMN note TEXT;',
    'CREATE TABLE lots (m INTEGER REFERENCES d1_migrations(id));',
    'CREATE TABLE lots (m INTEGER REFERENCES D1_MIGRATIONS);',
  ])
})

test('S2: an added column UNIQUE or PRIMARY KEY is not additive', async () => {
  await assertNone([
    'ALTER TABLE plain ADD COLUMN u TEXT UNIQUE;',
    'ALTER TABLE plain ADD COLUMN u INTEGER PRIMARY KEY;',
  ])
})

test('E5/S5: a foreign key of a new table to a column that is not the parent key is not additive', async () => {
  await assertNone([
    'CREATE TABLE lots (id TEXT PRIMARY KEY, company_slug TEXT REFERENCES companies(slug));',
    'CREATE TABLE lots (s TEXT, FOREIGN KEY (s) REFERENCES companies (name));',
    'CREATE TABLE lots (x TEXT, y TEXT, FOREIGN KEY (x, y) REFERENCES pairs(b, a));',
    'CREATE TABLE lots (x TEXT, FOREIGN KEY (x) REFERENCES pairs(a));',
    'CREATE TABLE a (id TEXT PRIMARY KEY, code TEXT UNIQUE); CREATE TABLE b (a_code TEXT REFERENCES a(code));',
  ])
})

test('E5/S5: a foreign key to a table without a declared primary key, or to no table, is not additive', async () => {
  await assertNone([
    'CREATE TABLE lots (code TEXT REFERENCES plain);',
    'CREATE TABLE lots (code TEXT REFERENCES plain(code));',
    'CREATE TABLE lots (code TEXT REFERENCES nowhere(id));',
    'CREATE TABLE b (a_code TEXT REFERENCES a(code)); CREATE TABLE a (id TEXT, code TEXT);',
  ])
})

test('E5/S5: a foreign key on an added column to a non-key column is not additive', async () => {
  await assertNone([
    'ALTER TABLE plain ADD COLUMN company_slug TEXT REFERENCES companies(slug);',
    'ALTER TABLE companies ADD COLUMN p TEXT REFERENCES plain;',
    'ALTER TABLE companies ADD COLUMN p TEXT REFERENCES plain(code);',
  ])
})

test('S1: PRAGMA, any of them, is not additive', async () => {
  await assertNone([
    'PRAGMA foreign_keys = OFF;',
    'PRAGMA defer_foreign_keys = ON;',
    'PRAGMA table_info(companies);',
    'CREATE TABLE lots (id TEXT); PRAGMA writable_schema = ON;',
  ])
})

test('S8: ATTACH is not additive and creates no file on disk', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'additive-attach-'))
  try {
    const file = join(dir, 'other.db').replaceAll('\\', '/')
    await assertNone([
      `ATTACH DATABASE '${file}' AS other;`,
      `ATTACH '${file}' AS other; CREATE TABLE other.t (id TEXT);`,
    ])
    assert.equal(existsSync(file), false, file)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('S8: loading an extension or calling a function other than printf, substr or length is not additive', async () => {
  await assertNone([
    "SELECT load_extension('evil');",
    "CREATE TABLE units (id TEXT); INSERT INTO units VALUES (lower('KG'));",
    'CREATE TABLE units (id BLOB); INSERT INTO units VALUES (randomblob(4));',
    "CREATE TABLE units (id TEXT); INSERT INTO units VALUES (upper(substr('kg', 1)));",
  ])
})

test('S1: a temporary table or view is not additive', async () => {
  await assertNone([
    'CREATE TEMP TABLE scratch (id TEXT);',
    'CREATE TEMPORARY TABLE scratch (id TEXT);',
    'CREATE TABLE temp.notes (id TEXT); CREATE UNIQUE INDEX i ON notes (id);',
    'CREATE TEMP VIEW v AS SELECT 1;',
  ])
})

test('E6/S7: a migration that fails to apply is not additive', async () => {
  await assertNone([
    'CREATE TABLE companies (id TEXT);',
    'CREATE TABLE lots (id TEXT); CREATE INDEX i ON nowhere (x);',
    'ALTER TABLE nowhere ADD COLUMN x TEXT;',
    'ALTER TABLE plain ADD;',
    'CREATE TABLE `lots (id text);',
    'CREATE TABLE lots (id TEXT, FOREIGN KEY (missing) REFERENCES companies(id));',
    'this is not sql',
  ])
})

test('S7: a base that fails to apply makes every added migration not additive', async () => {
  const added = [shard('0002_x.sql', 'CREATE TABLE lots (id TEXT PRIMARY KEY);')]
  for (const base of [
    [...BASE, shard('0001_z_broken.sql', 'CREATE TABLE broken (')],
    [
      shard('0000_a.sql', 'CREATE TABLE a (id TEXT);'),
      shard('0001_a.sql', 'CREATE TABLE a (id TEXT);'),
    ],
    [shard('0000_x.sql', 'ALTER TABLE nowhere ADD COLUMN x TEXT;')],
  ])
    assert.equal(await verdict({ base, added }), false, base.at(-1).text)
})
