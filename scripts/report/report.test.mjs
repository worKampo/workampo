// The real `pnpm help:report`, from its program to what it prints (ticket #781): the tests of help-key only check how
// the missing keys are worked out. No browser is needed, so it is here and not a journey.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { test } from 'node:test'
import { stripVTControlCharacters } from 'node:util'

const ROOT = join(import.meta.dirname, '../..')

test('@id:companies-359-8 the report lists the keys with no article and does not fail', () => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(import.meta.dirname, 'report.mjs')],
    { cwd: ROOT, encoding: 'utf8', timeout: 150_000 },
  )
  const output = stripVTControlCharacters(`${stdout}\n${stderr}`)
  assert.equal(status, 0, output)

  const lines = output.split(/\r?\n/).map((line) => line.trim())
  const at = lines.findIndex((line) => /^HELP_MISSING \d+$/.test(line))
  assert.notEqual(at, -1, output)
  const count = Number(lines[at].split(' ')[1])
  const missing = lines.slice(at + 1, at + 1 + count)
  // «companies» has no article yet; «structure» has one.
  assert.ok(missing.includes('companies'), output)
  assert.ok(!missing.includes('structure'), output)
})
