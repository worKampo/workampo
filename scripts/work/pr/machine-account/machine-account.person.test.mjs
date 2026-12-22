// Ticket 500, E5: outside the mode or with --by-person the token is not read: the person opens the
// PR and ticks CodeRabbit's box.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CONFIG, ISSUE_15 } from '../../test-support/fixtures.mjs'
import { pr } from '../pr.mjs'
import { checked, MODE, prIo, WITH, withMachineToken } from './machine-account.test-support.mjs'

// E5: mode off or --by-person: the token is not read, the person opens, and ticks the box.
const NOT_READ = [
  ['the mode off', CONFIG, WITH],
  ['--by-person', MODE, { ...WITH, byPerson: true }],
]

for (const [name, config, args] of NOT_READ)
  test(`E5: with ${name} and the token file present, the token is not read and the person ticks the box`, () => {
    const io = prIo()
    const read = io.readFile
    const readPaths = []
    io.readFile = (path) => {
      readPaths.push(path)
      return read(path)
    }
    pr(io, { args, config })
    assert.deepEqual(checked(io), [])
    assert.deepEqual(withMachineToken(io), [])
    assert.ok(!readPaths.some((path) => path.includes('agent-pr-token')))
    assert.doesNotMatch(io.output.join('\n'), /machine account/i)
    const out = io.output.join('\n')
    assert.match(out, /gh pr create --repo worKampo\/workampo/)
    assert.match(out, /tick .*Trigger review/i)
    assert.doesNotMatch(out, /@coderabbitai review/)
  })

test('E5: with no reviewable file the person message does not ask to tick the box', () => {
  const io = prIo({ changed: ['pnpm-lock.yaml'] })
  pr(io, { args: WITH, config: CONFIG })
  assert.doesNotMatch(io.output.join('\n'), /Trigger review|@coderabbitai review/)
  assert.match(io.output.join('\n'), /no reviewable file/)
})

test('E5: the person command keeps the labels it has today', () => {
  const io = prIo()
  pr(io, { args: WITH, config: CONFIG })
  const out = io.output.join('\n')
  for (const label of ISSUE_15.labels) assert.ok(out.includes(`--label '${label.name}'`), out)
})
