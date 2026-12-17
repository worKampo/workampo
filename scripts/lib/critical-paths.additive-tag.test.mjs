import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criticalFiles, levelOf, parseCriticalPaths } from './critical-paths.mjs'

const MIG = 'packages/db/migrations'

// Ticket #505: the `no-customers: level 2 if additive` tag. In the mode, an added regular .sql
// directly in `packages/db/migrations/<name>.d1/` counts at level 2 when SQLite says its folder's
// added migrations are additive over the folder at the merge base (`filesAtBase`), no .sql is
// deleted or modified in the diff and every base .sql is regular; drizzle's `meta/*.json` of such a
// folder too, when regular and every .sql of the diff is additive. Anything else stays level 1.
// T1 of #505: each test is `todo` until T3 lands.

const T3 = { todo: 'T3 of #505: the tag in criticalFiles' }
const TAGGED = parseCriticalPaths(
  [
    '## Level 1',
    '',
    '- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema and data migrations',
    '- `apps/api/src/index.ts` `no-customers: level 2` - composes the API',
    '',
  ].join('\n'),
)
const SHARD = `${MIG}/shard.d1`
const GLOBAL = `${MIG}/global.d1`
const COMPANIES =
  'CREATE TABLE `companies` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`name` text\n);\n'
// Each folder at the merge base: its files directly in it, the `meta` subfolder as git lists it.
const AT_BASE = {
  [SHARD]: [
    { path: `${SHARD}/0000_companies.sql`, mode: '100644', text: COMPANIES },
    { path: `${SHARD}/meta`, mode: '040000', text: null },
  ],
  [GLOBAL]: [{ path: `${GLOBAL}/0000_companies.sql`, mode: '100755', text: COMPANIES }],
}
const LOTS =
  'CREATE TABLE `lots` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`company_id` text NOT NULL REFERENCES `companies`(`id`)\n);\n--> statement-breakpoint\nCREATE INDEX `idx_lots__company_id` ON `lots` (`company_id`);\n'
const UPDATE = "UPDATE companies SET name = 'x';\n"

// A change `{ file, before, after, mode }`: the head mode is 100644 where the file exists there.
const added = (file, after) => ({ file, before: null, after, mode: '100644' })
const deletedFile = (file, before) => ({ file, before, after: null, mode: null })
const modifiedFile = (file, { before, after }) => ({ file, before, after, mode: '100644' })

// The mode is on unless `noCustomers` is given, undefined included.
function classifyTagged(changes, options = {}) {
  const { filesAtBase, paths = TAGGED } = options
  const noCustomers = 'noCustomers' in options ? options.noCustomers : true
  const sides = new Map(changes.map(({ file, ...rest }) => [file, rest]))
  const atBase =
    filesAtBase ??
    ((folder) => {
      const files = AT_BASE[folder.replace(/\/$/, '')]
      if (!files) throw new Error(`no folder ${folder} in the fake`)
      return files
    })
  return criticalFiles({
    files: [...sides.keys()],
    paths,
    contentOf: (file) => sides.get(file),
    noCustomers,
    filesAtBase: atBase,
  })
}

const lots = added(`${SHARD}/0001_create_lots.sql`, LOTS)
const snapshot = added(`${SHARD}/meta/0001_snapshot.json`, '{"version":"6","tables":{}}')
const journal = modifiedFile(`${SHARD}/meta/_journal.json`, {
  before: '{"version":"7","entries":[]}',
  after: '{"version":"7","entries":[{"idx":1,"tag":"0001_create_lots"}]}',
})

test(
  'parseCriticalPaths: `no-customers: level 2 if additive` right after the glob is read (#505)',
  T3,
  () => {
    assert.deepEqual(TAGGED[0], {
      glob: 'packages/db/migrations/**',
      level: 1,
      noCustomers: 'level 2 if additive',
    })
    const [extra] = parseCriticalPaths(
      '## Level 1\n- `a/**` `no-customers: level 2 if additive but` - r\n',
    )
    assert.ok(!('noCustomers' in extra))
  },
)

test('levelOf is unchanged by the tag: a migration is level 1 (#505)', T3, () => {
  assert.equal(levelOf(lots.file, TAGGED), 1)
  assert.equal(levelOf(snapshot.file, TAGGED), 1)
})

test(
  'E1: an additive added .sql of shard.d1 is level 2 in the mode, its meta/*.json too',
  T3,
  () => {
    assert.deepEqual(classifyTagged([lots, snapshot, journal]), {
      level1: [],
      level2: [lots.file, snapshot.file, journal.file],
    })
    const exec = { ...added(`${GLOBAL}/0001_create_lots.sql`, LOTS), mode: '100755' }
    assert.deepEqual(classifyTagged([exec]), { level1: [], level2: [exec.file] })
  },
)

test(
  'S6: the same .sql or meta json with a head mode that is not a regular file is level 1',
  T3,
  () => {
    for (const mode of ['120000', '160000', '040000', '100664', '', null, undefined]) {
      const sql = { ...lots, mode }
      assert.deepEqual(classifyTagged([sql]), { level1: [sql.file], level2: [] }, String(mode))
      const meta = { ...snapshot, mode }
      assert.deepEqual(
        classifyTagged([lots, meta]),
        { level1: [meta.file], level2: [lots.file] },
        String(mode),
      )
    }
  },
)

test('E6: an added .sql beside a deleted .sql is level 1: it can be a rename', T3, () => {
  const deleted = deletedFile(`${SHARD}/0000_companies.sql`, COMPANIES)
  assert.deepEqual(classifyTagged([lots, deleted]), {
    level1: [lots.file, deleted.file],
    level2: [],
  })
  const elsewhere = deletedFile(`${GLOBAL}/0000_companies.sql`, COMPANIES)
  assert.deepEqual(classifyTagged([lots, elsewhere]), {
    level1: [lots.file, elsewhere.file],
    level2: [],
  })
})

test('E6: a modified existing .sql is level 1, and the added one beside it too', T3, () => {
  const modified = modifiedFile(`${SHARD}/0000_companies.sql`, {
    before: COMPANIES,
    after: `${COMPANIES}ALTER TABLE companies ADD note text;\n`,
  })
  assert.deepEqual(classifyTagged([modified]), { level1: [modified.file], level2: [] })
  assert.deepEqual(classifyTagged([lots, modified]), {
    level1: [lots.file, modified.file],
    level2: [],
  })
})

test(
  'S6: a .sql not directly in a <name>.d1/ folder, or another file there, is level 1',
  T3,
  () => {
    for (const file of [
      `${MIG}/0001_create_lots.sql`,
      `${SHARD}/sub/0001_create_lots.sql`,
      `${SHARD}/meta/0001_create_lots.sql`,
      `${MIG}/shard/0001_create_lots.sql`,
      `${MIG}/shard.d1.old/0001_create_lots.sql`,
      `${SHARD}/0001_create_lots.txt`,
      `${SHARD}/0001_snapshot.json`,
      `${MIG}/meta/0001_snapshot.json`,
    ]) {
      const odd = added(file, LOTS)
      assert.deepEqual(classifyTagged([odd]), { level1: [file], level2: [] }, file)
    }
  },
)

test(
  'E3: a meta json when some .sql of the diff is not additive is level 1, with that .sql',
  T3,
  () => {
    const update = added(`${SHARD}/0001_fix.sql`, UPDATE)
    assert.deepEqual(classifyTagged([update, snapshot, journal]), {
      level1: [update.file, snapshot.file, journal.file],
      level2: [],
    })
    // The other folder's .sql is not additive: the meta json of shard.d1 waits for every .sql.
    const other = added(`${GLOBAL}/0001_fix.sql`, UPDATE)
    assert.deepEqual(classifyTagged([lots, other, snapshot]), {
      level1: [other.file, snapshot.file],
      level2: [lots.file],
    })
  },
)

test('E3: two added migrations of one folder, one not additive: both level 1', T3, () => {
  const update = added(`${SHARD}/0002_fix.sql`, UPDATE)
  assert.deepEqual(classifyTagged([lots, update]), {
    level1: [lots.file, update.file],
    level2: [],
  })
})

test(
  'S7: the base folder that cannot be read, or holds a .sql that is not regular, is level 1',
  T3,
  () => {
    const throwing = () => {
      throw new Error('git ls-tree failed')
    }
    for (const filesAtBase of [throwing, () => null, () => 'x']) {
      assert.deepEqual(classifyTagged([lots, snapshot], { filesAtBase }), {
        level1: [lots.file, snapshot.file],
        level2: [],
      })
    }
    for (const mode of ['120000', '160000', null]) {
      const filesAtBase = () => [{ path: `${SHARD}/0000_companies.sql`, mode, text: COMPANIES }]
      assert.deepEqual(
        classifyTagged([lots], { filesAtBase }),
        { level1: [lots.file], level2: [] },
        String(mode),
      )
    }
    // No filesAtBase at all: nothing to judge with.
    const sides = new Map([[lots.file, lots]])
    assert.deepEqual(
      criticalFiles({
        files: [lots.file],
        paths: TAGGED,
        contentOf: (file) => sides.get(file),
        noCustomers: true,
      }),
      { level1: [lots.file], level2: [] },
    )
  },
)

test(
  'E5: an added .sql judged over the folder at the merge base: a parent missing there is level 1',
  T3,
  () => {
    // lots references companies, which this base does not have.
    const filesAtBase = () => []
    assert.deepEqual(classifyTagged([lots], { filesAtBase }), { level1: [lots.file], level2: [] })
  },
)

test(
  'E7: with the mode off or not given, the additive migration and its meta json are level 1',
  T3,
  () => {
    for (const noCustomers of [false, undefined, 'true'])
      assert.deepEqual(
        classifyTagged([lots, snapshot, journal], { noCustomers }),
        { level1: [lots.file, snapshot.file, journal.file], level2: [] },
        String(noCustomers),
      )
  },
)

test('E3: an untagged level 1 glob over the same migration keeps it level 1', T3, () => {
  const paths = parseCriticalPaths(
    [
      '## Level 1',
      '- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema',
      '- `packages/db/migrations/shard.d1/**` - the shard',
      '',
    ].join('\n'),
  )
  assert.deepEqual(classifyTagged([lots], { paths }), { level1: [lots.file], level2: [] })
})
