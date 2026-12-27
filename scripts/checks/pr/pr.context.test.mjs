import assert from 'node:assert/strict'
import { test } from 'node:test'
import { branchTicket } from './pr.context.mjs'
import { parseAddedLines, parseNameStatus } from './pr.git-output.mjs'
import { context, logOf, RENOVATE } from './pr.test-support.mjs'

test('reads the ticket from the branch', () => {
  assert.equal(branchTicket('feature/15-invite-by-email'), 15)
  assert.equal(branchTicket('hotfix/3-x'), 3)
  assert.equal(branchTicket('feature/invite'), null)
  assert.equal(branchTicket('feature/15-Invite'), null)
})

test('reads name-status -z with renames, deletions and odd names', () => {
  const text = 'M\0a.ts\0R087\0old/x.ts\0new/x.ts\0D\0gone.ts\0A\0dir/"q"\ttab.ts\0'
  assert.deepEqual(parseNameStatus(text), [
    { status: 'M', paths: ['a.ts'] },
    { status: 'R', paths: ['old/x.ts', 'new/x.ts'] },
    { status: 'D', paths: ['gone.ts'] },
    { status: 'A', paths: ['dir/"q"\ttab.ts'] },
  ])
})

test('keeps only added lines with their line, across hunks', () => {
  const diff = [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -0,0 +4,2 @@',
    '+one',
    '++two',
    '@@ -9 +11 @@',
    '-gone',
    '\\ No newline at end of file',
    '+three',
  ].join('\n')
  assert.deepEqual(parseAddedLines(diff, 'a.ts'), [
    { file: 'a.ts', line: 4, text: 'one' },
    { file: 'a.ts', line: 5, text: '+two' },
    { file: 'a.ts', line: 11, text: 'three' },
  ])
})

test('added lines that look like file headers stay content of the real file', () => {
  const diff = [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -1,2 +1,4 @@',
    '--- a/README.md',
    '+++ b/README.md',
    '-- x',
    '++++ b/x',
    '+++ /dev/null',
    '+plain',
  ].join('\n')
  assert.deepEqual(
    parseAddedLines(diff, 'a.ts').map(({ file, text }) => [file, text]),
    [
      ['a.ts', '++ b/README.md'],
      ['a.ts', '+++ b/x'],
      ['a.ts', '++ /dev/null'],
      ['a.ts', 'plain'],
    ],
  )
  assert.throws(() => parseAddedLines('@@ -1 +1,2 @@\n+only one', 'a.ts'), /truncated/)
})

test('binary files add no lines', () => {
  const diff =
    'diff --git a/i.png b/i.png\nindex 1..2 100644\nBinary files a/i.png and b/i.png differ\n'
  assert.deepEqual(parseAddedLines(diff, 'i.png'), [])
})

test('added lines come from one diff per file named by the -z listing', () => {
  const calls = []
  const ctx = context({
    calls,
    routes: [
      [/^git diff --name-status -z/, 'M\0a.ts\0R090\0old.ts\0new.ts\0D\0gone.ts\0'],
      [/^git diff -U0 .* -- :\(literal\)a\.ts$/, '@@ -1 +1 @@\n-x\n+++ b/README.md\n'],
      [/^git diff -U0 .* -- :\(literal\)old\.ts :\(literal\)new\.ts$/, '@@ -0,0 +3 @@\n+y\n'],
    ],
  })
  assert.deepEqual(ctx.addedLines(), [
    { file: 'a.ts', line: 1, text: '++ b/README.md' },
    { file: 'new.ts', line: 3, text: 'y' },
  ])
  assert.equal(calls.filter((call) => call.includes('gone.ts') && call.includes('-U0')).length, 0)
})

test('Renovate needs its branch, every commit by its bot and the bot as PR author', () => {
  const bot = { sha: 'r1', email: RENOVATE, name: 'renovate[bot]' }
  const ctx = ({ ref, commits, prAuthor = 'renovate[bot]' }) =>
    context({
      env: { HEAD_REF: ref, PR_AUTHOR: prAuthor },
      routes: [[/^git log/, logOf(commits)]],
    })
  assert.equal(ctx({ ref: 'renovate/all-minor', commits: [bot] }).isRenovate(), true)
  assert.equal(
    ctx({ ref: 'renovate/all-minor', commits: [bot, { sha: 'h1' }] }).isRenovate(),
    false,
  )
  assert.equal(ctx({ ref: 'feature/9-x', commits: [bot] }).isRenovate(), false)
  assert.equal(
    ctx({ ref: 'renovate/all-minor', commits: [bot], prAuthor: 'mallory' }).isRenovate(),
    false,
  )
  assert.equal(
    ctx({ ref: 'renovate/all-minor', commits: [bot], prAuthor: null }).isRenovate(),
    false,
  )
})
