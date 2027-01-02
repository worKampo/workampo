import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { commandsOf, planParts, SUITES } from './parts.mjs'
import { verdict } from './parts.verdict.mjs'

const ROOT = new URL('../../../', import.meta.url)
const { scripts } = JSON.parse(readFileSync(new URL('package.json', ROOT), 'utf8'))
const PLAYWRIGHT = createRequire(import.meta.url).resolve('@playwright/test/cli')

const plan = (check, { tasks = [], migrations = [] } = {}) =>
  planParts(check, { affected: () => tasks, migrations: () => migrations })
const ids = (...args) => plan(...args).map((part) => part.id)
const E2E = ['@workampo/web#e2e', '@workampo/api#e2e', '@workampo/bo#e2e']

test('a PR of the app gets every part once', () => {
  for (const [check, tasks] of [
    ['check', ['@workampo/core#test']],
    ['e2e', E2E],
  ]) {
    const parts = plan(check, { tasks, migrations: ['new.sql'] })
    for (const [suite, { machines }] of Object.entries(SUITES[check])) {
      const shards = parts.filter((part) => part.suite === suite).map((part) => part.shard)
      const all = Array.from({ length: machines }, (_, i) => `${i + 1}/${machines}`)
      assert.deepEqual(shards, machines === 1 ? [''] : all, suite)
    }
    assert.equal(new Set(parts.map((part) => part.id)).size, parts.length)
  }
})

test('a PR that only touches the flow starts no machine for the browser nor for the core', () => {
  assert.deepEqual(ids('e2e'), [])
  assert.deepEqual(ids('check'), ['rest'])
})

test('the migrations have their machine only when the PR adds one', () => {
  assert.deepEqual(ids('check', { migrations: ['new.sql'] }), ['rest', 'migrations'])
})

test('every part of a plan can be run, and a part never passes for the whole suite', () => {
  const parts = [
    ...plan('check', { tasks: ['@workampo/core#test'], migrations: ['new.sql'] }),
    ...plan('e2e', { tasks: E2E }),
  ]
  for (const { suite, shard } of parts) {
    const commands = commandsOf(suite, shard)
    assert.equal(commands.at(-1).includes(`--shard=${shard}`), shard !== '', suite)
  }
  for (const wrong of [undefined, '0/5', '6/5', '1', '1/5 --grep=x'])
    assert.throws(() => commandsOf('web', wrong), /needs its part/)
  assert.throws(() => commandsOf('rest', '1/2'), /has no parts/)
  assert.throws(() => commandsOf('other'), /Unknown suite/)
  assert.throws(() => planParts('other'), /Unknown check/)
})

// Whoever adds a check to `pnpm check:ci` has to add it to a part too, or the CI would not run it.
test('the parts of check are the steps of pnpm check:ci', () => {
  assert.equal(
    scripts['check:ci'],
    [
      'turbo run typecheck lint test --affected --cache-dir=.turbo/cache',
      'pnpm check:static',
      'pnpm db:backward-compat',
    ].join(' && '),
  )
  assert.deepEqual(commandsOf('rest').at(-1), ['check:static'])
  assert.deepEqual(commandsOf('migrations'), [['db:backward-compat']])
})

async function journeys(app, ...args) {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    // Not the config's reporters: several runs at once would write the same HTML report.
    [PLAYWRIGHT, 'test', '--list', '--reporter=list', ...args],
    { cwd: fileURLToPath(new URL(`apps/${app}/`, ROOT)), maxBuffer: 2 ** 26 },
  )
  return stdout
    .split('\n')
    .filter((line) => line.includes(' › '))
    .map(journeyOf)
}

// From `[project] › file:line:column › titles`, all but the position: Playwright has given the same
// journey one line in the whole suite and another in its part.
const journeyOf = (line) => line.trim().replace(/:\d+:\d+(?= › )/, '')

test('a journey is the same whatever its line, and another in another project, file or title', () => {
  const line = '  [web] › a.e2e.ts:104:3 › on a phone › at 10:20:30 › opens'
  const journey = '[web] › a.e2e.ts › on a phone › at 10:20:30 › opens'
  assert.equal(journeyOf(line), journey)
  assert.equal(journeyOf(line.replace('104:3', '117:5')), journey)
  for (const [from, to] of [
    ['[web]', '[phone]'],
    ['a.e2e.ts', 'b.e2e.ts'],
    ['on a phone', 'on a tablet'],
  ])
    assert.notEqual(journeyOf(line.replace(from, to)), journey)
})

/** Why the parts are not the whole suite, each journey by its name; empty when they are. */
function problemsOf(whole, lists) {
  const inParts = lists.flat()
  const repeated = inParts.filter((journey, i) => inParts.indexOf(journey) !== i)
  return [
    ...whole.filter((journey) => !inParts.includes(journey)).map((j) => `In no part: ${j}`),
    ...[...new Set(repeated)].map((j) => `More than once in the parts: ${j}`),
    ...inParts.filter((journey) => !whole.includes(journey)).map((j) => `Not in the suite: ${j}`),
    ...lists.flatMap((list, i) => (list.length > 0 ? [] : [`Empty part: ${i + 1}`])),
  ]
}

test('parts that are not the whole suite say which journey is missing, repeated or extra', () => {
  assert.deepEqual(problemsOf(['a', 'b'], [['b'], ['a']]), [])
  assert.deepEqual(problemsOf(['a', 'b'], [['a']]), ['In no part: b'])
  assert.deepEqual(problemsOf(['a', 'b'], [['a', 'b'], ['b']]), ['More than once in the parts: b'])
  assert.deepEqual(problemsOf(['a'], [['a'], ['c']]), ['Not in the suite: c'])
  assert.deepEqual(problemsOf(['a'], [['a'], []]), ['Empty part: 2'])
})

for (const app of ['web', 'api'])
  test(`the parts of ${app} add up to its whole suite, each journey once`, async () => {
    const parts = plan('e2e', { tasks: E2E }).filter((part) => part.suite === app)
    const [whole, ...lists] = await Promise.all([
      journeys(app),
      ...parts.map((part) => journeys(app, `--shard=${part.shard}`)),
    ])
    assert.ok(whole.length > 0)
    assert.deepEqual(problemsOf(whole, lists), [])
  })

// `vitest list` does not read --shard, so Vitest is asked for the split itself, with nothing run.
test('the parts of the core add up to all its test files, each one once', async () => {
  const root = fileURLToPath(new URL('modules/_core/', ROOT))
  const vitestPath = createRequire(`${root}package.json`).resolve('vitest/node')
  const { createVitest } = await import(pathToFileURL(vitestPath).href)
  const cwd = process.cwd()
  process.chdir(root)
  const vitest = await createVitest('test', { root, watch: false })
  try {
    const whole = await vitest.globTestSpecifications()
    const count = SUITES.check.core.machines
    const parts = []
    for (let index = 1; index <= count; index++) {
      vitest.config.shard = { index, count }
      const sequencer = new vitest.config.sequence.sequencer(vitest)
      parts.push(await sequencer.shard([...whole]))
    }
    const names = (specs) => specs.map((spec) => `${spec.project.name} ${spec.moduleId}`).toSorted()
    assert.ok(whole.length > 0)
    assert.deepEqual(names(parts.flat()), names(whole))
    for (const part of parts) assert.ok(part.length > 0)
  } finally {
    await vitest.close()
    process.chdir(cwd)
  }
})

const needs = (parts, asked = '[{}]') => ({
  plan: { result: 'success', outputs: { parts: asked } },
  parts: { result: parts },
})

test('the check is green only when every part was, or when none was needed', () => {
  assert.equal(verdict(needs('success')), null)
  assert.equal(verdict(needs('skipped', '[]')), null)
  for (const result of ['failure', 'cancelled', 'skipped', undefined])
    assert.match(verdict(needs(result)), /Not every part is green/, result)
  // No plan: nobody knows which parts were needed.
  for (const result of ['failure', 'cancelled', 'skipped'])
    assert.match(verdict({ plan: { result }, parts: { result: 'skipped' } }), /The plan/, result)
  assert.match(verdict({}), /The plan/)
})

test('the verdict ends its machine in red, also when it is told nothing', () => {
  const file = fileURLToPath(new URL('parts.verdict.mjs', import.meta.url))
  const status = (NEEDS) =>
    spawnSync(process.execPath, [file], { env: { ...process.env, NEEDS } }).status
  assert.equal(status(JSON.stringify(needs('success'))), 0)
  assert.equal(status(JSON.stringify(needs('cancelled'))), 1)
  assert.equal(status(''), 1)
})
