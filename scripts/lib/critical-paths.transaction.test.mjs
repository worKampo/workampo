import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criticalFiles, isCommentOnly, parseCriticalPaths } from './critical-paths.mjs'

// Ticket #501: wrangler deletes BEGIN TRANSACTION and COMMIT from a migration before splitting it,
// even in comments, so a SQL file holding one is never a comment-only change.

const PATHS = parseCriticalPaths(
  '## Level 1\n- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema\n',
)
const FILE = 'packages/db/migrations/global.d1/0022_note.sql'
const SQL = '-- ticket: #1\n/* note *BEGIN TRANSACTION;/ DROP TABLE core_users; /* */\n'

test('E3: an added migration whose only text is a comment with a transaction word is level 1', () => {
  for (const noCustomers of [true, false]) {
    const result = criticalFiles({
      files: [FILE],
      paths: PATHS,
      contentOf: () => ({ before: null, after: SQL, mode: '100644' }),
      noCustomers,
    })
    assert.deepEqual(result, { level1: [FILE], level2: [] }, `noCustomers ${noCustomers}`)
  }
})

test('E3: a transaction word on either side, any case, stops a SQL file being comment-only', () => {
  assert.equal(isCommentOnly(FILE, { before: '-- a\n', after: '-- b\n' }), true)
  for (const word of ['begin transaction', 'COMMIT', 'Commit']) {
    assert.equal(isCommentOnly(FILE, { before: null, after: `-- ${word}\n` }), false, word)
    assert.equal(isCommentOnly(FILE, { before: `/* ${word} */`, after: '' }), false, word)
  }
  // Not a SQL file: the words mean nothing.
  assert.equal(isCommentOnly('a.mjs', { before: '// commit\n', after: '// x\n' }), true)
})
