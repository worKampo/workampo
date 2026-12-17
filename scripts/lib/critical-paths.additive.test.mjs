import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// Ticket #505, `areAdditiveMigrations({ base, added })`: what SQLite says is additive. Each added
// migration of one database folder runs in an in-memory SQLite over the folder's migrations at the
// merge base, as wrangler's query, under a deny-by-default authorizer, and the schema before and
// after is compared; the SQL text is never read. This file: what is additive (E1, E2), the real
// migrations of the repo, wrangler's order, the folder judged as one unit, and that it never throws.
//
// T1 of #505: every test is `todo` until the analyzer lands (T2); the analyzer is loaded inside
// each test, so its absence fails each test alone, not the file.

const ANALYZER = new URL('./critical-paths-additive.mjs', import.meta.url).href
const SHARD = 'packages/db/migrations/shard.d1'
const GLOBAL = 'packages/db/migrations/global.d1'
const TODO = { todo: 'T2 of #505: the analyzer' }

const at = (folder) => (name, text) => ({ path: `${folder}/${name}`, text })
const shard = at(SHARD)

// A small base: a parent with a declared primary key, a table with none, one with a composite
// key. No rows, as a real base at the merge base usually has none.
const BASE = [
  shard(
    '0000_companies.sql',
    'CREATE TABLE `companies` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`slug` text NOT NULL,\n\t`name` text\n);\n--> statement-breakpoint\nCREATE UNIQUE INDEX `uq_companies__slug` ON `companies` (`slug`);\n',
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

// Each text alone as the one added migration over the small base.
async function assertEach(texts, expected) {
  for (const text of texts)
    assert.equal(await verdict({ added: [shard('0002_x.sql', text)] }), expected, text)
}

// The repo's migrations of a folder, from the file system, in filename order.
function real(folder) {
  const dir = new URL(`../../${folder}/`, import.meta.url)
  return readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .toSorted()
    .map((name) => at(folder)(name, readFileSync(new URL(name, dir), 'utf8')))
}

const LOTS = [
  'CREATE TABLE `lots` (',
  '\t`id` text PRIMARY KEY NOT NULL,',
  '\t`company_id` text NOT NULL,',
  '\t`name` text NOT NULL,',
  '\tFOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE cascade',
  ');',
  '--> statement-breakpoint',
  'CREATE INDEX `idx_lots__company_id` ON `lots` (`company_id`);',
  '',
].join('\n')

test(
  'E1: a new table lots with company_id REFERENCES companies(id) and an index on it is additive',
  TODO,
  async () => {
    assert.equal(await verdict({ added: [shard('0002_create_lots.sql', LOTS)] }), true)
  },
)

test(
  'E1: a new table whose foreign key names the parent with or without its key, any case or quoting, is additive',
  TODO,
  async () => {
    await assertEach(
      [
        'CREATE TABLE lots (id TEXT PRIMARY KEY, company_id TEXT REFERENCES companies(id));',
        'CREATE TABLE lots (id TEXT PRIMARY KEY, company_id TEXT REFERENCES companies);',
        'CREATE TABLE lots (id TEXT PRIMARY KEY, company_id TEXT REFERENCES "Companies"("ID"));',
        'CREATE TABLE lots (id TEXT, c TEXT, FOREIGN KEY (c) REFERENCES [companies] ([id]) ON DELETE CASCADE);',
        'CREATE TABLE lots (x TEXT, y TEXT, FOREIGN KEY (x, y) REFERENCES pairs(a, b));',
        'CREATE TABLE lots (x TEXT, y TEXT, FOREIGN KEY (x, y) REFERENCES pairs);',
        'CREATE TABLE lots (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES lots(id));',
        'CREATE TABLE a (id TEXT PRIMARY KEY); CREATE TABLE b (a_id TEXT REFERENCES a(id));',
      ],
      true,
    )
  },
)

test(
  'E1: any index on a new table is additive: unique, partial or on an expression',
  TODO,
  async () => {
    await assertEach(
      [
        'CREATE TABLE notes (id TEXT PRIMARY KEY, slug TEXT); CREATE UNIQUE INDEX notes_slug ON notes (slug);',
        'CREATE TABLE "Notes" (id TEXT); CREATE UNIQUE INDEX main.i ON "NOTES" (id);',
        'CREATE TABLE main.[notes] (id TEXT); CREATE UNIQUE INDEX i ON notes (id);',
        'CREATE TABLE notes (id TEXT, p TEXT); CREATE UNIQUE INDEX i ON notes (id) WHERE p IS NULL;',
        "CREATE TABLE notes (id TEXT); CREATE INDEX i ON notes ((id || '-'));",
        "CREATE TABLE notes (id TEXT, CONSTRAINT notes_id CHECK (id != ''));",
      ],
      true,
    )
  },
)

test('E2: a simple index on an existing table is additive', TODO, async () => {
  await assertEach(
    [
      'CREATE INDEX idx_companies__name ON companies (name);',
      'CREATE INDEX `idx` ON `companies` (`name` DESC, `id`);',
      'CREATE INDEX IF NOT EXISTS idx ON plain (code ASC, label);',
      'CREATE INDEX idx ON companies (name COLLATE NOCASE);',
    ],
    true,
  )
})

test(
  'E2: an added column that admits nulls or has a default is additive, NOT NULL with a default too',
  TODO,
  async () => {
    await assertEach(
      [
        'ALTER TABLE companies ADD COLUMN note TEXT;',
        'ALTER TABLE companies ADD note text;',
        'ALTER TABLE `companies` ADD `count` integer DEFAULT 0 NOT NULL;',
        "alter table companies add column kind text default 'x; DROP TABLE companies' not null;",
        'ALTER TABLE main.companies ADD COLUMN "sep" TEXT DEFAULT \';\';',
        'ALTER TABLE plain ADD COLUMN company_id TEXT REFERENCES companies(id);',
        'ALTER TABLE plain ADD COLUMN company_id TEXT REFERENCES "companies" ("ID");',
        'ALTER TABLE plain ADD COLUMN company_id TEXT REFERENCES companies;',
      ],
      true,
    )
  },
)

test(
  'E1: rows inserted into a table the same migration creates are additive, printf included',
  TODO,
  async () => {
    await assertEach(
      [
        "CREATE TABLE units (id TEXT PRIMARY KEY, label TEXT); INSERT INTO units (id, label) VALUES ('kg', 'kilo'), ('t', 'tonne');",
        "CREATE TABLE units (id TEXT PRIMARY KEY, label TEXT); INSERT INTO units VALUES ('kg', printf('%s-%d', 'k', 1)) ON CONFLICT DO NOTHING;",
        "CREATE TABLE IF NOT EXISTS units (id TEXT PRIMARY KEY); INSERT INTO UNITS (id) VALUES ('kg');",
      ],
      true,
    )
  },
)

test(
  'E1: a new table under IF NOT EXISTS, a unicode name, tabs, CRLF and a last line comment are additive',
  TODO,
  async () => {
    await assertEach(
      [
        'CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY);',
        'CREATE TABLE "lotes_año" (id TEXT PRIMARY KEY, "descripción" TEXT);',
        'CREATE TABLE notes (\r\n\tid TEXT PRIMARY KEY\r\n);\r\n',
        'CREATE TABLE notes (id TEXT); -- no newline after this comment',
        "CREATE TABLE x (a text DEFAULT '$a:b#c?@');",
      ],
      true,
    )
  },
)

test(
  'E1: several added migrations of one folder are judged together, in any order given',
  TODO,
  async () => {
    const create = shard('0002_create_lots.sql', LOTS)
    const alter = shard('0003_add_lots_note.sql', 'ALTER TABLE lots ADD COLUMN note TEXT;')
    const index = shard('0004_index_companies.sql', 'CREATE INDEX i ON companies (name);')
    assert.equal(await verdict({ added: [create, alter, index] }), true)
    assert.equal(await verdict({ added: [index, alter, create] }), true)
  },
)

test(
  'E3: one additive and one not in the same folder: the unit is not additive',
  TODO,
  async () => {
    const create = shard('0002_create_lots.sql', LOTS)
    const update = shard('0003_fix.sql', "UPDATE companies SET name = 'x';")
    assert.equal(await verdict({ added: [create, update] }), false)
    assert.equal(await verdict({ added: [update, create] }), false)
  },
)

test(
  'E6: the base is applied in wrangler order, leading number then name, whatever order it comes in',
  TODO,
  async () => {
    const base = [
      shard('10_add_extra.sql', 'ALTER TABLE things ADD COLUMN extra TEXT;'),
      shard('9_create_things.sql', 'CREATE TABLE things (id TEXT PRIMARY KEY);'),
    ]
    const added = [shard('11_index.sql', 'CREATE INDEX i ON things (extra);')]
    assert.equal(await verdict({ base, added }), true)
    assert.equal(await verdict({ base: base.toReversed(), added }), true)
  },
)

test('E6: the added migrations run in wrangler order too: 10 after 9', TODO, async () => {
  const added = [
    shard('10_add_note.sql', 'ALTER TABLE things ADD COLUMN note TEXT;'),
    shard('9_create_things.sql', 'CREATE TABLE things (id TEXT PRIMARY KEY);'),
  ]
  assert.equal(await verdict({ base: [], added }), true)
})

test('E1: the repo migrations that only add are additive over their real base', TODO, async () => {
  const global = real(GLOBAL)
  const named = (prefix) => global.findIndex(({ path }) => path.includes(`/${prefix}_`))
  // 0007 creates members (foreign keys to companies and users, a check, indexes).
  const members = named('0007')
  assert.equal(await verdict({ base: global.slice(0, members), added: [global[members]] }), true)
  // 0021 adds a nullable column to core_company_creation_requests.
  const language = named('0021')
  assert.equal(await verdict({ base: global.slice(0, language), added: [global[language]] }), true)
  // shard 0000 creates units with a partial unique index, over an empty base.
  const [units] = real(SHARD)
  assert.equal(await verdict({ base: [], added: [units] }), true)
})

test(
  'E1: a new core table referencing core_companies(id) over the whole real global base is additive',
  TODO,
  async () => {
    const added = [
      at(GLOBAL)(
        '0099_create_core_lots.sql',
        'CREATE TABLE `core_lots` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`company_id` text NOT NULL REFERENCES `core_companies`(`id`)\n);\n--> statement-breakpoint\nCREATE INDEX `idx_core_lots__company_id` ON `core_lots` (`company_id`);\n',
      ),
    ]
    assert.equal(await verdict({ base: real(GLOBAL), added }), true)
  },
)

test(
  'E3: the repo migrations that change what exists are not additive over their real base',
  TODO,
  async () => {
    const global = real(GLOBAL)
    const named = (prefix) => global.findIndex(({ path }) => path.includes(`/${prefix}_`))
    // 0005 inserts a row into shards, which 0004 created; 0012 renames users and drops an index.
    for (const prefix of ['0005', '0012']) {
      const i = named(prefix)
      assert.equal(await verdict({ base: global.slice(0, i), added: [global[i]] }), false, prefix)
    }
  },
)

test('S7: it never throws: anything it cannot judge is false', TODO, async () => {
  const { areAdditiveMigrations } = await import(ANALYZER)
  const odd = [
    {},
    { base: BASE },
    { base: BASE, added: null },
    { base: null, added: [shard('0002_x.sql', LOTS)] },
    { base: 'x', added: 'y' },
    { base: BASE, added: [shard('0002_x.sql', null)] },
    { base: BASE, added: [{ path: null, text: LOTS }] },
    { base: [shard('0000_x.sql', 42)], added: [shard('0002_x.sql', LOTS)] },
  ]
  for (const input of odd) {
    let result
    assert.doesNotThrow(() => {
      result = areAdditiveMigrations(input)
    }, JSON.stringify(input))
    assert.equal(result, false, JSON.stringify(input))
  }
  assert.doesNotThrow(() => areAdditiveMigrations())
  assert.equal(areAdditiveMigrations(), false)
})

test('S7: the answer is a boolean, true only when additive', TODO, async () => {
  const { areAdditiveMigrations } = await import(ANALYZER)
  assert.strictEqual(
    areAdditiveMigrations({ base: BASE, added: [shard('0002_x.sql', LOTS)] }),
    true,
  )
  const drop = [shard('0002_x.sql', 'DROP TABLE plain;')]
  assert.strictEqual(areAdditiveMigrations({ base: BASE, added: drop }), false)
})

test('the ExperimentalWarning of node:sqlite is not printed', TODO, () => {
  const script = [
    `const { areAdditiveMigrations } = await import(${JSON.stringify(ANALYZER)})`,
    `const added = [{ path: '${SHARD}/0000_a.sql', text: 'CREATE TABLE a (id TEXT);' }]`,
    'process.stdout.write(String(areAdditiveMigrations({ base: [], added })))',
  ].join('\n')
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    env: { ...process.env, NODE_OPTIONS: '' },
    encoding: 'utf8',
  })
  assert.equal(run.status, 0, run.stderr)
  assert.equal(run.stdout, 'true')
  assert.doesNotMatch(run.stderr, /ExperimentalWarning/)
})
