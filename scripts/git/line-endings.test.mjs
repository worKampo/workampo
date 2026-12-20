import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { lfPaths, stagedToLf, withLf } from './line-endings.mjs'

// Every git call drops GIT_*: inside the pre-commit hook of a linked worktree, GIT_DIR points at the
// real repo (docs/learnings.md).
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const git = (args, cwd) => execFileSync('git', args, { cwd, env, encoding: 'utf8' })
const gitBytes = (path, cwd) => execFileSync('git', ['show', `:${path}`], { cwd, env })

function newRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'line-endings-'))
  git(['init', '-q'], dir)
  git(['config', 'core.autocrlf', 'true'], dir)
  writeFileSync(join(dir, '.gitattributes'), '* text=auto eol=lf\n*.bat eol=crlf\n*.bin binary\n')
  return dir
}
const read = (dir, path) => readFileSync(join(dir, path), 'latin1')

test('withLf turns every CRLF into LF and leaves LF text and binaries alone', () => {
  assert.equal(withLf(Buffer.from('a\r\nb\r\n')).toString(), 'a\nb\n')
  assert.equal(withLf(Buffer.from('a\nb\n')), null)
  assert.equal(withLf(Buffer.from('a\r\n\0b')), null)
  assert.equal(withLf(Buffer.from('ñ\r\n', 'latin1')).toString('latin1'), 'ñ\n')
})

test('lfPaths keeps what .gitattributes makes LF text, not eol=crlf nor binary', () => {
  const dir = newRepo()
  assert.deepEqual(lfPaths(['a.md', 'run.bat', 'x.bin', 'src/b.ts'], { root: dir, git }), [
    'a.md',
    'src/b.ts',
  ])
})

test('a staged file with CRLF only on disk becomes LF; one with other unstaged changes does not', () => {
  const dir = newRepo()
  writeFileSync(join(dir, 'a.md'), 'one\r\ntwo\r\n')
  writeFileSync(join(dir, 'b.md'), 'one\r\ntwo\r\n')
  git(['add', 'a.md', 'b.md'], dir)
  writeFileSync(join(dir, 'b.md'), 'one\r\ntwo\r\nthree\r\n')

  const fixed = stagedToLf(['a.md', 'b.md'], { root: dir, git, index: gitBytes })

  assert.deepEqual(fixed, ['a.md'])
  assert.equal(read(dir, 'a.md'), 'one\ntwo\n')
  assert.equal(read(dir, 'b.md'), 'one\r\ntwo\r\nthree\r\n')
})

const hook = fileURLToPath(new URL('../../.claude/hooks/lf.mjs', import.meta.url))
const runHook = (dir, file_path) =>
  spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path }, cwd: dir }),
    env: { ...env, CLAUDE_PROJECT_DIR: dir },
    encoding: 'utf8',
  }).status

test('the hook leaves a file an agent wrote with CRLF in LF, and respects eol=crlf', () => {
  const dir = newRepo()
  writeFileSync(join(dir, 'new.ts'), 'const a = 1\r\n')
  writeFileSync(join(dir, 'run.bat'), 'echo\r\n')

  assert.equal(runHook(dir, join(dir, 'new.ts')), 0)
  assert.equal(runHook(dir, 'run.bat'), 0)

  assert.equal(read(dir, 'new.ts'), 'const a = 1\n')
  assert.equal(read(dir, 'run.bat'), 'echo\r\n')
})

test('the hook never touches a file outside the project nor fails on a missing one', () => {
  const dir = newRepo()
  const outside = mkdtempSync(join(tmpdir(), 'line-endings-out-'))
  writeFileSync(join(outside, 'x.md'), 'a\r\n')

  assert.equal(runHook(dir, join(outside, 'x.md')), 0)
  assert.equal(runHook(dir, join(dir, 'missing.md')), 0)

  assert.equal(read(outside, 'x.md'), 'a\r\n')
})
