import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const hook = fileURLToPath(new URL('../../.claude/hooks/read-range.mjs', import.meta.url))
const run = (event) =>
  spawnSync(process.execPath, [hook], { input: JSON.stringify(event), encoding: 'utf8' }).status
const dir = mkdtempSync(join(tmpdir(), 'read-range-'))
const file = (name, text) => {
  writeFileSync(join(dir, name), text)
  return join(dir, name)
}
const short = file('short.md', 'one\ntwo\n')
const manyLines = file('lines.mjs', 'x\n'.repeat(12_100))
const longLine = file('wide.md', `${'word '.repeat(6000)}\n`)
const read = (file_path, more = {}) => ({ tool_name: 'Read', tool_input: { file_path, ...more } })
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command }, cwd: dir })

test('a whole Read of a long file is blocked, one paragraph per line or many short lines', () => {
  assert.equal(run(read(manyLines)), 2)
  assert.equal(run(read(longLine)), 2)
})

test('a Read by range, of a short file, of an image or of a missing file is allowed', () => {
  assert.equal(run(read(longLine, { offset: 1, limit: 20 })), 0)
  assert.equal(run(read(short)), 0)
  assert.equal(run(read(file('code.mjs', 'x\n'.repeat(400)))), 0)
  assert.equal(run(read(file('big.png', 'x'.repeat(30_000)))), 0)
  assert.equal(run(read(join(dir, 'missing.md'))), 0)
  mkdirSync(join(dir, 'tool-results'))
  assert.equal(run(read(file(join('tool-results', 'out.txt'), 'x'.repeat(30_000)))), 0)
})

test('a bare cat of a long file is blocked; a piped or short one is not', () => {
  assert.equal(run(bash('cat wide.md')), 2)
  assert.equal(run(bash(`cat "${longLine}"`)), 2)
  assert.equal(run(bash('cat wide.md | cut -c1-300')), 0)
  assert.equal(run(bash('cat short.md')), 0)
})

test('an input it cannot parse is let through', () => {
  assert.equal(spawnSync(process.execPath, [hook], { input: 'nope', encoding: 'utf8' }).status, 0)
})
