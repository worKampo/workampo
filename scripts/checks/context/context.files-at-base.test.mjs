import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context, failure } from './test-support.mjs'

// Ticket #505: `filesAtBase(folder)` gives the analysis of added migrations the database folder at
// the merge base: every entry directly in the folder (`git ls-tree -z <merge base> -- <folder>/`,
// not recursive) with its git mode and its text. It throws when git cannot list the folder.
// T1 of #505: each test is `todo` until T4 lands.

const T4 = { todo: 'T4 of #505: contentOf gives the head mode, filesAtBase the folder' }

test(
  'filesAtBase lists the files directly in a folder at the merge base, with mode and text (#505)',
  T4,
  () => {
    const calls = []
    const listing = [
      '100644 blob o1\tdb/x.d1/0000_a.sql\0',
      '100755 blob o2\tdb/x.d1/0001_b.sql\0',
      '120000 blob o3\tdb/x.d1/link.sql\0',
      '040000 tree t1\tdb/x.d1/meta\0',
    ].join('')
    const blobs = { o1: 'A', o2: 'B', o3: 'target.sql' }
    const paths = {
      'db/x.d1/0000_a.sql': 'A',
      'db/x.d1/0001_b.sql': 'B',
      'db/x.d1/link.sql': 'target.sql',
    }
    const ctx = context({
      calls,
      routes: [
        [/^git merge-base base head$/, 'mb\n'],
        [/^git ls-tree -z mb -- db\/x\.d1\/?$/, listing],
        [/^git cat-file blob /, (args) => blobs[args.at(-1)]],
        [/^git show --no-textconv mb:/, (args) => paths[args.at(-1).slice(3)]],
      ],
    })
    const sql = ctx
      .filesAtBase('db/x.d1')
      .filter(({ path }) => path.endsWith('.sql'))
      .toSorted((a, b) => a.path.localeCompare(b.path))
    assert.deepEqual(sql, [
      { path: 'db/x.d1/0000_a.sql', mode: '100644', text: 'A' },
      { path: 'db/x.d1/0001_b.sql', mode: '100755', text: 'B' },
      { path: 'db/x.d1/link.sql', mode: '120000', text: 'target.sql' },
    ])
    assert.ok(
      calls.some((call) => /^git ls-tree -z mb -- db\/x\.d1\/$/.test(call)),
      calls.join('\n'),
    )
    assert.ok(!calls.some((call) => call.includes(' -r ')), 'not recursive')
  },
)

test('filesAtBase throws when git cannot list the folder (#505)', T4, () => {
  const ctx = context({
    routes: [
      [/^git merge-base base head$/, 'mb\n'],
      [/^git ls-tree /, failure(128, 'fatal: not a tree object\n')],
    ],
  })
  assert.throws(() => ctx.filesAtBase('db/x.d1'), /exit 128/)
})
