import assert from 'node:assert/strict'
import { test } from 'node:test'

import { quietCheck } from './quiet-check.mjs'

const STEPS = ['typecheck', 'lint', 'tests'].map((name) => ({
  name,
  command: 'pnpm',
  args: ['run', name],
}))

function harness(failing) {
  const ran = []
  const logged = []
  return {
    ran,
    logged,
    io: {
      log: (text) => logged.push(text),
      run: (command, args) => {
        ran.push([command, ...args].join(' '))
        const failed = args.at(-1) === failing
        return { status: failed ? 1 : 0, output: `noisy output of ${args.at(-1)}\nline 2` }
      },
    },
  }
}

test('quietCheck prints one short line with the name of each green step and nothing else', async () => {
  const { ran, logged, io } = harness(null)
  assert.equal(await quietCheck(STEPS, io), 0)
  assert.equal(ran.length, 3)
  assert.equal(logged.length, 3)
  for (const [i, line] of logged.entries()) {
    assert.ok(line.includes(STEPS[i].name), line)
    assert.ok(line.length <= 80 && !line.includes('\n'), line)
  }
  assert.ok(!logged.join('\n').includes('noisy output'))
})

test('quietCheck prints the full output of the first failing step, returns non-zero and runs no later step', async () => {
  const { ran, logged, io } = harness('lint')
  assert.notEqual(await quietCheck(STEPS, io), 0)
  assert.deepEqual(ran, ['pnpm run typecheck', 'pnpm run lint'])
  const out = logged.join('\n')
  assert.ok(out.includes('noisy output of lint\nline 2'), out)
  assert.ok(!out.includes('noisy output of typecheck'), out)
  assert.ok(!out.includes('tests'), out)
  assert.ok(logged[0].includes('typecheck'))
})
