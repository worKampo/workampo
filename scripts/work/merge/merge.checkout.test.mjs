import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BASE,
  DIFF,
  FETCH_MASTER,
  FETCH_PR,
  HEAD,
  MASTER,
  mergeIo,
  merges,
  runMerge,
} from './merge.test-support.mjs'

// `pnpm work merge` judges a PR with master's code and data, never the PR's own: it runs only from a
// clean checkout at an up-to-date origin/master, and reads the PR's diff with git, pinned to the
// head SHA GitHub gives (the SHA the merge is asked for).

const MIGRATION = 'packages/db/migrations/0009_x.sql'
const SQL = 'ALTER TABLE x ADD COLUMN y TEXT;\n'
const at = (io, prefix) => io.calls.findIndex((c) => c.join(' ').startsWith(prefix))
const readsPr = (io) => io.calls.some((c) => c.join(' ').includes('/pulls/7'))

test('merge fetches master before it judges anything', async () => {
  const io = mergeIo()
  const out = await runMerge(io)
  assert.ok(merges(io), out)
  assert.ok(at(io, FETCH_MASTER) >= 0, out)
  assert.ok(at(io, FETCH_MASTER) < at(io, 'git status --porcelain'))
  assert.ok(at(io, FETCH_MASTER) < at(io, 'gh api'))
})

test('merge refuses from a checkout with uncommitted changes, before reading the PR', async () => {
  const io = mergeIo({ status: ' M scripts/work/merge/gates.mjs\n' })
  const out = await runMerge(io)
  assert.match(out, /main folder on an up-to-date master: pnpm work sync/)
  assert.ok(!readsPr(io), out)
  assert.ok(!merges(io), out)
})

test('merge refuses from a checkout whose HEAD is not origin/master (a ticket branch)', async () => {
  const io = mergeIo({ head: 'c'.repeat(40) })
  const out = await runMerge(io)
  assert.match(out, /main folder on an up-to-date master: pnpm work sync/)
  assert.ok(!readsPr(io), out)
  assert.ok(!merges(io), out)
})

test('merge fetches the PR head and refuses when it is not the head GitHub gives', async () => {
  const io = mergeIo({ fetched: 'd'.repeat(40) })
  const out = await runMerge(io)
  assert.ok(at(io, FETCH_PR) >= 0, out)
  assert.match(out, new RegExp(`${HEAD.slice(0, 7)}.*ddddddd|ddddddd.*${HEAD.slice(0, 7)}`))
  assert.ok(!merges(io), out)
})

test('the changed files come from git at the pinned head, never from the .diff media type', async () => {
  const io = mergeIo()
  const out = await runMerge(io)
  assert.ok(merges(io), out)
  assert.ok(at(io, DIFF) >= 0, io.calls.map((c) => c.join(' ')).join('\n'))
  assert.ok(!io.calls.some((c) => c.join(' ').includes('application/vnd.github.diff')))
  assert.ok(!io.calls.some((c) => c.join(' ').includes('/pulls/7/files')))
})

test('a renamed file counts with both paths: a rename out of a gate is the person`s', async () => {
  const io = mergeIo({
    files: [{ status: 'R100', from: '.github/rulesets/master.json', path: 'docs/old.json' }],
  })
  const out = await runMerge(io)
  assert.match(out, /own gates; lo fusiona la persona: .*\.github\/rulesets\/master\.json/)
  assert.ok(!merges(io), out)
})

test('a critical file is read with git at the merge base and at the head', async () => {
  const io = mergeIo({
    files: [MIGRATION],
    contents: { [MIGRATION]: { before: SQL, after: `-- why\n${SQL}` } },
  })
  const out = await runMerge(io)
  assert.ok(merges(io), out)
  assert.ok(at(io, `git merge-base ${MASTER} ${HEAD}`) >= 0)
  assert.ok(at(io, `git cat-file blob ${BASE}:${MIGRATION}`) >= 0)
  assert.ok(at(io, `git cat-file blob ${HEAD}:${MIGRATION}`) >= 0)
})

test('a critical file that cannot be read on a side it exists on counts', async () => {
  const io = mergeIo({
    files: [MIGRATION],
    contents: { [MIGRATION]: { before: null, after: SQL } },
  })
  const out = await runMerge(io)
  assert.match(out, /level 1/i)
  assert.ok(!merges(io), out)
})

test('a deleted critical file is not read at the head and counts', async () => {
  const io = mergeIo({
    files: [{ status: 'D', path: MIGRATION }],
    contents: { [MIGRATION]: { before: SQL, after: null } },
  })
  const out = await runMerge(io)
  assert.match(out, /level 1/i)
  assert.equal(at(io, `git cat-file blob ${HEAD}:`), -1)
  assert.ok(!merges(io), out)
})
