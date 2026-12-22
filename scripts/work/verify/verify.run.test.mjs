import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAIN, slashes, TICKET_DIR } from '../_shared/work-test-support.mjs'
import { HELP, parseArgs } from '../work-args/work-args.mjs'
import { joined, movesFolder, runArgs, said, untouched } from './verify.checks.test-support.mjs'
import { checkVerifyArgs, RUN_HELP, run } from './verify.mjs'
import { DATA, HEAD, MARK, TICKET, verifyIo } from './verify.test-support.mjs'

test('run: on master with no branch it serves the folder on port 8787 and says which commit', async () => {
  const io = verifyIo({ folderBranch: '', pushed: false })
  await run(io, runArgs({ freshData: true }))
  const calls = joined(io)
  assert.ok(!calls.some((c) => /^git (\S+ )*(fetch|ls-remote)|^gh /.test(c)), calls.join('\n'))
  assert.deepEqual(movesFolder(io), [])
  assert.deepEqual(io.removed, [DATA])
  assert.ok(io.spawned[0].includes('8787'), io.spawned[0].join(' '))
  assert.match(io.output.join('\n'), /at abc1230 on no branch\./)
  assert.deepEqual(io.warnings, [])
  // Not a ticket's check: verify --pull refuses it.
  assert.deepEqual(JSON.parse(io.writes[MARK]), { branch: '', commit: HEAD, dir: TICKET_DIR })
})

test('run: launched from the main folder it serves that folder with its own database', async () => {
  const main = slashes(MAIN)
  const io = verifyIo({ toplevel: main, folderBranch: 'master', database: 'seeded' })
  await run(io, runArgs({ freshData: true }))
  assert.deepEqual(io.removed, [`${main}/apps/api/.wrangler/verify`])
  assert.ok(io.spawned[0].at(-1).startsWith(`${main}/`), io.spawned[0].join(' '))
  assert.equal(slashes(JSON.parse(io.writes[MARK]).dir), main)
  assert.ok(!joined(io).some((c) => c.includes(TICKET)), joined(io).join('\n'))
  assert.match(io.output.join('\n'), /at abc1230 on master\./)
})

test('run: uncommitted changes are served too, with a warning', async () => {
  const io = verifyIo({ database: 'seeded', dirty: ' M apps/api/src/x.ts\n' })
  await run(io, runArgs({ keepData: true }))
  assert.equal(io.spawned.length, 1)
  assert.match(said(io), /uncommitted changes: they are served too/)
  assert.match(io.output.join('\n'), /on feature\/9-automation, with uncommitted changes\./)
})

test('run: the refusals it shares with verify stop it before touching anything', async () => {
  assert.throws(() => checkVerifyArgs({ command: 'run' }), /run needs --fresh-data/)
  const cases = [
    [{}, {}, /run needs --fresh-data/],
    [{}, { freshData: true, keepData: true }, /run takes --fresh-data or --keep-data/],
    [{ listening: [8787] }, { freshData: true }, /already listens on http:\/\/127\.0\.0\.1:8787/],
    [{ listening: [5173] }, { freshData: true, live: true }, /localhost:5173/],
    [{ database: 'unseeded' }, { keepData: true }, /run pnpm work run --fresh-data/],
  ]
  for (const [state, flags, message] of cases) {
    const io = verifyIo(state)
    await assert.rejects(run(io, runArgs(flags)), message)
    untouched(io)
  }
})

test('run: the install, migrations, seed and servers run without credentials', async () => {
  const io = verifyIo({ serving: [], after: true })
  Object.assign(io.env, { GH_TOKEN: 'g', SENTRY_AUTH_TOKEN: 's', PATH: '/bin' })
  await run(io, runArgs({ freshData: true, live: true }))
  assert.equal(io.spawned.length, 2)
  // Only Vite's env (the second spawn) adds WORKAMPO_API_PORT, the app port.
  const blank = { GH_TOKEN: '', SENTRY_AUTH_TOKEN: '' }
  const [wrangler, vite] = io.spawnedEnvs
  for (const env of [...io.envs, wrangler]) assert.deepEqual(env, blank)
  assert.deepEqual(vite, { ...blank, WORKAMPO_API_PORT: '8787' })
})

test('run parses and documents its flags: no ticket number, no --pull', () => {
  assert.ok(HELP.includes(RUN_HELP))
  const args = parseArgs(['run', '--keep-data', '--live', '--open'])
  assert.deepEqual([args.command, args.keepData, args.live, args.open], ['run', true, true, true])
  assert.ok(RUN_HELP.includes('--open'))
  assert.throws(() => parseArgs(['run', '9', '--fresh-data']), /run takes no issue numbers/)
  assert.throws(() => parseArgs(['run', '--pull']), /Unknown option "--pull"/)
  assert.throws(() => parseArgs(['run']), /run needs --fresh-data/)
})
