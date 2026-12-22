// Note 618: `pnpm work screens <n>` starts the folder's app as `pnpm work run` does (or uses the one
// running), takes the screenshots into .work/screens-<n>/ and stops the app it started.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { slashes } from '../_shared/work-test-support.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { verifyIo } from '../verify/verify.test-support.mjs'
import { parseArgs } from '../work-args/work-args.mjs'
import { screens } from './screens.mjs'

const MOCKUP = 'http://localhost:8770/screens/app/Structure.dc.html'
const ARGS = {
  command: 'screens',
  numbers: [618],
  name: 'structure-tree',
  path: '/c/northwind/structure',
}

function shooter() {
  const given = []
  const shoot = async (options) => {
    given.push(options)
    return [`${options.dir}/${options.name}-desktop-light-app.png`]
  }
  return { given, shoot }
}
const run = (io, { shoot, ...flags }) =>
  screens(io, { args: { ...ARGS, ...flags }, config: CONFIG, shoot })

test('with the app running it takes the screenshots into .work/screens-<n>/ and starts nothing', async () => {
  const io = verifyIo({ serving: [true] })
  const { given, shoot } = shooter()
  await run(io, { mockup: MOCKUP, shoot: shoot })
  assert.equal(io.spawned.length, 0)
  assert.equal(given[0].app, 'http://127.0.0.1:8787/c/northwind/structure')
  assert.equal(given[0].mockup, MOCKUP)
  assert.ok(slashes(given[0].dir).endsWith('/.work/screens-618'), given[0].dir)
  assert.match(io.output.at(-1), /1 screenshots in \.work\/screens-618\/: the reviewer's ui pass/)
})

test('with no app it starts it as run does, then stops it after the screenshots', async () => {
  const io = verifyIo({ serving: [false, true] })
  const { given, shoot } = shooter()
  await run(io, { freshData: true, shoot: shoot })
  assert.equal(io.spawned.length, 1)
  assert.ok(io.spawned[0].includes('8787'), io.spawned[0].join(' '))
  assert.equal(given.length, 1)
  assert.deepEqual(io.calls.at(-1), ['kill', '4242'])
})

test('the app it started is stopped also when a screenshot fails', async () => {
  const io = verifyIo({ serving: [false, true] })
  const shoot = async () => {
    throw new Error('The app showed its sign-in page')
  }
  await assert.rejects(run(io, { freshData: true, shoot: shoot }), /sign-in page/)
  assert.deepEqual(io.calls.at(-1), ['kill', '4242'])
})

test('with no app and no database choice it refuses before starting anything', async () => {
  const io = verifyIo({ serving: [false] })
  await assert.rejects(
    run(io, { shoot: shooter().shoot }),
    /No app at http:\/\/127\.0\.0\.1:8787: give --fresh-data/,
  )
  assert.equal(io.spawned.length, 0)
})

test('screens needs a lower-case --name and an app --path, and takes one ticket', async () => {
  await assert.rejects(
    run(verifyIo(), { name: 'Tree', shoot: shooter().shoot }),
    /--name <screen>-<state>/,
  )
  await assert.rejects(run(verifyIo(), { path: undefined, shoot: shooter().shoot }), /needs --path/)
  await assert.rejects(
    run(verifyIo(), { path: ['C', 'c/x'].join(':/'), shoot: shooter().shoot }),
    /without the first slash/,
  )
  assert.throws(() => parseArgs(['screens', '--name', 'x']), /screens takes one issue number/)
  const args = parseArgs([
    'screens',
    '618',
    '--name',
    'x',
    '--path',
    '/c',
    '--mockup',
    MOCKUP,
    '--fresh-data',
  ])
  assert.deepEqual([args.name, args.path, args.mockup, args.freshData], ['x', '/c', MOCKUP, true])
  assert.throws(() => parseArgs(['screens', '618', '--live']), /Unknown option "--live"/)
})

test('the app path may come without its first slash', async () => {
  const { given, shoot } = shooter()
  await run(verifyIo({ serving: [true] }), { path: 'c/northwind/structure', shoot: shoot })
  assert.equal(given[0].app, 'http://127.0.0.1:8787/c/northwind/structure')
})
