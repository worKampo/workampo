import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  criticalFiles,
  isCommentOnly,
  levelOf,
  parseCriticalPaths,
  patchesByFile,
} from './critical-paths.mjs'

// A -U0 patch of one file: each hunk is a list of lines with their + or - prefix.
const patch = (path, ...hunks) =>
  [
    `diff --git a/${path} b/${path}`,
    `--- a/${path}`,
    `+++ b/${path}`,
    ...hunks.flatMap((lines) => ['@@ -1 +1 @@', ...lines]),
    '',
  ].join('\n')

test('reads "- `glob`" lines with the level of their `## Level N` heading', () => {
  const text = [
    '# Critical paths',
    '- `before/**` - no heading yet',
    '## Level 2',
    'text `x`',
    '  - `indented`',
    '- `deploy/**` - infra',
    '### Detail',
    '- `hooks/**`',
    '## Level 1',
    '- `db/**`',
    '## Notes',
    '- `after/**`',
  ].join('\n')
  assert.deepEqual(parseCriticalPaths(text), [
    { glob: 'before/**', level: 1 },
    { glob: 'deploy/**', level: 2 },
    { glob: 'hooks/**', level: 2 },
    { glob: 'db/**', level: 1 },
    { glob: 'after/**', level: 1 },
  ])
  assert.deepEqual(parseCriticalPaths(null), [])
})

test('a file takes the strictest level that matches it', () => {
  const paths = [
    { glob: 'scripts/**', level: 2 },
    { glob: 'scripts/db/**', level: 1 },
  ]
  assert.equal(levelOf('scripts/db/x.mjs', paths), 1)
  assert.equal(levelOf('scripts/deploy/x.mjs', paths), 2)
  assert.equal(levelOf('apps/x.ts', paths), 0)
})

test('blank lines and comments of the language do not count', () => {
  const js = patch('a.ts', ['+// note', '-/* old */', '+ * more', '+', '+   '])
  assert.ok(isCommentOnly('a.ts', js))
  assert.ok(isCommentOnly('w.jsonc', patch('w.jsonc', ['+  // binding'])))
  // A removed SQL comment `-- x` is the patch line `--- x`, after the hunk header.
  assert.ok(isCommentOnly('m.sql', patch('m.sql', ['--- old note', '+-- new note'])))
  assert.ok(isCommentOnly('ci.yml', patch('ci.yml', ['+  # step note'])))
  assert.ok(isCommentOnly('run.sh', patch('run.sh', ['-# old', '+# new'])))
})

test('code, a shebang and a comment of another language count', () => {
  assert.ok(!isCommentOnly('a.ts', patch('a.ts', ['+// note', '+const x = 1'])))
  assert.ok(!isCommentOnly('run.sh', patch('run.sh', ['-#!/bin/sh', '+#!/bin/bash'])))
  assert.ok(!isCommentOnly('m.sql', patch('m.sql', ['+// not SQL'])))
  assert.ok(!isCommentOnly('ci.yml', patch('ci.yml', ['+-- not YAML'])))
})

test('a block comment counts only whole, within one run of lines', () => {
  const doc = ['+/**', '+ * Why.', '+ */']
  assert.ok(isCommentOnly('a.ts', patch('a.ts', doc)))
  assert.ok(isCommentOnly('a.ts', patch('a.ts', ['+/* a */'])))
  // Two lines that comment out the code between them.
  assert.ok(!isCommentOnly('a.ts', patch('a.ts', ['+/*'], ['+*/'])))
  assert.ok(!isCommentOnly('a.ts', patch('a.ts', ['-/*'], ['-*/'])))
  assert.ok(!isCommentOnly('a.ts', patch('a.ts', ['+/*', ' check()', '+*/'])))
  // Code after the comment on the same line.
  assert.ok(!isCommentOnly('a.ts', patch('a.ts', ['+/* a */ run()'])))
  assert.ok(!isCommentOnly('a.ts', patch('a.ts', ['+/*', '+ */ run()'])))
})

test('no patch, no hunk or an unknown extension counts', () => {
  assert.ok(!isCommentOnly('a.ts', null))
  assert.ok(!isCommentOnly('a.ts', 'diff --git a/a.ts b/a.ts\nold mode 100644\nnew mode 100755\n'))
  assert.ok(!isCommentOnly('a.json', patch('a.json', ['+// x'])))
  assert.ok(!isCommentOnly('notes.zzz', patch('notes.zzz', ['+# x'])))
})

test('a whole diff splits into each file, a deletion under its old path', () => {
  const deleted =
    'diff --git a/gone.sh b/gone.sh\n--- a/gone.sh\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n'
  const binary = 'diff --git a/i.png b/i.png\nBinary files a/i.png and b/i.png differ\n'
  // An added line that looks like a header stays in its file.
  const kept = patch('a.ts', ['+diff --git a/b.ts b/b.ts'])
  const patches = patchesByFile(`${kept}${deleted}${binary}`)
  assert.deepEqual([...patches.keys()], ['a.ts', 'gone.sh'])
  assert.equal(patches.get('gone.sh'), deleted)
  assert.deepEqual(patchesByFile(null), new Map())
})

test('critical files by level, reading patches only of critical files', () => {
  const paths = [
    { glob: 'db/**', level: 1 },
    { glob: 'deploy/**', level: 2 },
  ]
  const patches = {
    'db/a.sql': patch('db/a.sql', ['+SELECT 1;']),
    'db/b.sql': patch('db/b.sql', ['+-- note']),
    'deploy/c.mjs': patch('deploy/c.mjs', ['+run()']),
  }
  const read = []
  const result = criticalFiles({
    files: ['db/a.sql', 'db/b.sql', 'deploy/c.mjs', 'apps/x.ts'],
    paths,
    patchOf: (file) => {
      read.push(file)
      return patches[file]
    },
  })
  assert.deepEqual(result, { level1: ['db/a.sql'], level2: ['deploy/c.mjs'] })
  assert.deepEqual(read, ['db/a.sql', 'db/b.sql', 'deploy/c.mjs'])
})
