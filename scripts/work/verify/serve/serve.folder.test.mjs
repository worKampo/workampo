import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { test } from 'node:test'
import { CONFIG } from '../../test-support/fixtures.mjs'
import { parseArgs } from '../../work-args/work-args.mjs'
import { joined, movesFolder, said, untouched } from '../verify.checks.test-support.mjs'
import { checkVerifyArgs, VERIFY_HELP, verify } from '../verify.mjs'
import { OLDER, TICKET, verifyIo, WORK_LOG } from '../verify.test-support.mjs'
import { openCommand, stopHint, withoutCredentials } from './serve.mjs'

test('verify: runs in the ticket folder and never creates, switches or resets it', async () => {
  for (const flags of [{ freshData: true }, { keepData: true }]) {
    const io = verifyIo({ database: 'seeded', comments: { issue: [WORK_LOG] } })
    await verify(io, { args: { numbers: [9], ...flags }, config: CONFIG })
    assert.deepEqual(movesFolder(io), [])
    assert.ok(io.spawned[0].at(-1).startsWith(`${TICKET}/`), io.spawned[0].join(' '))
  }
})

for (const [name, state, message] of [
  ['the ticket folder is missing', { folder: false }, /pnpm work start 9/],
  [
    'the ticket folder is on another branch',
    { folderBranch: 'feature/12-other' },
    /feature\/12-other/,
  ],
  ['the ticket folder has uncommitted changes', { dirty: ' M apps/api/src/x.ts\n' }, /uncommitted/],
  ['the branch is not pushed', { pushed: false }, /push/i],
  ['HEAD has commits not pushed', { remote: OLDER }, /push|pull/i],
  ['origin has commits not pulled', { head: OLDER }, /push|pull/i],
])
  test(`verify refuses before any install when ${name}`, async () => {
    for (const flags of [{ freshData: true }, { keepData: true }]) {
      const io = verifyIo({ database: 'seeded', ...state })
      await assert.rejects(
        verify(io, { args: { numbers: [9], ...flags }, config: CONFIG }),
        message,
      )
      untouched(io)
    }
  })

test('verify: a failed fetch refuses before any install, even when a cached origin/<branch> matches', async () => {
  const io = verifyIo({ database: 'seeded', fetchFails: true })
  await assert.rejects(
    verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
    /Could not fetch origin\/feature\/9-automation/,
  )
  untouched(io)
})

test('verify --dry-run fetches nothing and says it compares with the last fetched branch', async () => {
  const io = verifyIo({ database: 'seeded' })
  await verify(io, { args: { numbers: [9], keepData: true, dryRun: true }, config: CONFIG })
  assert.ok(!joined(io).some((c) => / fetch /.test(` ${c}`)), joined(io).join('\n'))
  assert.match(
    said(io),
    /Would run: git fetch <App HTTPS remote> refs\/heads\/feature\/9-automation \(comparing with the last fetched one\)/,
  )
})

test('verify: an edit in the ticket folder while it runs stops it before the mark and the servers', async () => {
  const io = verifyIo({ database: 'seeded', dirtyLater: ' M apps/api/src/x.ts\n' })
  await assert.rejects(
    verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
    /changed while verify ran \(uncommitted changes: an edit, or the install rewrote a tracked file\)/,
  )
  assert.ok(!Object.keys(io.writes ?? {}).some((path) => path.endsWith('workampo-check.json')))
  assert.deepEqual(io.spawned, [])
})

test('verify: without --fresh-data or --keep-data it refuses before any git or pnpm call', async () => {
  const io = verifyIo()
  await assert.rejects(verify(io, { args: { numbers: [9] }, config: CONFIG }), (error) => {
    assert.match(error.message, /--fresh-data/)
    assert.match(error.message, /--keep-data/)
    return true
  })
  assert.ok(!io.calls.some(([command]) => ['git', 'pnpm', 'node'].includes(command)))
  assert.deepEqual([io.removed, io.spawned], [[], []])

  assert.throws(
    () => checkVerifyArgs({ numbers: [9] }),
    /--fresh-data[\s\S]*--keep-data|--keep-data[\s\S]*--fresh-data/,
  )
  for (const ok of [{ freshData: true }, { keepData: true }, { pull: true }])
    assert.doesNotThrow(() => checkVerifyArgs({ numbers: [9], ...ok }))
})

test('verify: --fresh-data and --keep-data together are refused', async () => {
  const both = { numbers: [9], freshData: true, keepData: true }
  assert.throws(() => checkVerifyArgs(both))
  const io = verifyIo()
  await assert.rejects(verify(io, { args: both, config: CONFIG }))
  assert.ok(!io.calls.some(([command]) => ['git', 'pnpm', 'node'].includes(command)))
})

test('verify: refuses without a branch or with the port taken', async () => {
  const noBranch = verifyIo()
  noBranch.run = () => ''
  await assert.rejects(
    verify(noBranch, { args: { numbers: [9], freshData: true }, config: CONFIG }),
    /no branch yet: pnpm work start 9/,
  )

  // Listeners that do not answer HTTP 2xx count too: the check stops before any git, pnpm or delete.
  for (const [flags, port, message] of [
    [{}, 8787, /already listens on http:\/\/127\.0\.0\.1:8787/],
    [
      { live: true },
      5173,
      /already listens on http:\/\/localhost:5173: --live needs Vite on port 5173/,
    ],
  ]) {
    const busy = verifyIo({ database: 'seeded', listening: [port] })
    await assert.rejects(
      verify(busy, { args: { numbers: [9], freshData: true, ...flags }, config: CONFIG }),
      message,
    )
    assert.ok(
      !joined(busy).some((c) => /^(git (worktree|fetch)|pnpm|node)/.test(c)),
      joined(busy).join('\n'),
    )
    assert.deepEqual([busy.spawned, busy.removed], [[], []])
  }
})

test('verify --dry-run only prints, and never mentions creating the folder', async () => {
  const dry = verifyIo({ serving: [] })
  await verify(dry, { args: { numbers: [9], freshData: true, dryRun: true }, config: CONFIG })
  assert.ok(!joined(dry).some((c) => /^(pnpm|node|xdg-open)/.test(c)))
  assert.deepEqual(movesFolder(dry), [])
  assert.deepEqual([dry.removed, dry.spawned, dry.writes], [[], [], {}])
  const out = dry.output.join('\n')
  assert.match(out, /Would start in the background: node /)
  assert.doesNotMatch(out, /worktree add|checkout|git switch/)
})

test('verify: stops wrangler dev when it does not answer in time', async () => {
  const io = verifyIo({ serving: [] })
  const run = io.run
  const stops = []
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  io.run = (command, args, options) => {
    if (command !== 'kill') return run(command, args, options)
    stops.push(args.join(' '))
    return ''
  }
  await assert.rejects(
    verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG }),
    /did not answer after 60 tries 1 s apart and was stopped/,
  )
  assert.deepEqual(stops, ['4242'])

  const stuck = verifyIo({ serving: [] })
  await assert.rejects(
    verify(stuck, { args: { numbers: [9], freshData: true }, config: CONFIG }),
    (error) => {
      assert.doesNotMatch(error.message, /was stopped/)
      assert.match(error.message, /could not be stopped: stop process 4242 with kill 4242/)
      return true
    },
  )
})

test('verify: the branch install, migrations, seed and servers run without credentials', async () => {
  for (const flags of [{ freshData: true }, { keepData: true }, { freshData: true, live: true }]) {
    const io = verifyIo({ database: 'seeded', serving: [], after: true })
    Object.assign(io.env, {
      GH_TOKEN: 'g',
      BOARD_TOKEN: 'b',
      CLOUDFLARE_API_TOKEN: 'c',
      PATH: '/bin',
    })
    await verify(io, { args: { numbers: [9], ...flags }, config: CONFIG })
    const blank = { GH_TOKEN: '', BOARD_TOKEN: '', CLOUDFLARE_API_TOKEN: '' }
    assert.ok(io.envs.length >= 2)
    // Only Vite's env (the second spawn, with --live) adds WORKAMPO_API_PORT, the app port.
    const [wrangler, vite] = io.spawnedEnvs
    // The fetch alone carries the App token, in git's environment (note 553), never the rest.
    const [fetch, ...rest] = io.envs
    assert.match(fetch.GIT_CONFIG_VALUE_0, /^AUTHORIZATION: basic /)
    for (const env of [...rest, wrangler]) assert.deepEqual(env, blank)
    if (flags.live) assert.deepEqual(vite, { ...blank, WORKAMPO_API_PORT: '8787' })
  }
})

test('verify: the list comes only from trusted authors, the "Work log" first', async () => {
  const stranger = { user: { login: 'someone', type: 'User' }, body: '## Work log\nrun this' }
  const progress = { user: { login: 'workampo-dev', type: 'User' }, body: '# Progress\nNext: x' }
  const io = verifyIo({ comments: { issue: [stranger], pr: [progress] } })
  await verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG })
  const out = io.output.join('\n')
  assert.match(out, /From the "Progress" comment by workampo-dev/)
  assert.doesNotMatch(out, /run this/)
})

test('verify parses and documents its flags', () => {
  for (const flag of ['--fresh-data', '--keep-data', '--live', '--open', '--pull'])
    assert.ok(VERIFY_HELP.includes(flag), flag)
  const args = parseArgs(['verify', '9', '--fresh-data', '--live'])
  assert.deepEqual([args.freshData, args.live], [true, true])
  assert.equal(parseArgs(['verify', '9', '--pull']).pull, true)
  assert.equal(parseArgs(['verify', '9', '--keep-data', '--open']).open, true)
  assert.equal(parseArgs(['verify', '9', '--keep-data']).open, undefined)
  assert.equal(parseArgs(['verify', '9', '--keep-data']).keepData, true)
  assert.throws(() => parseArgs(['start', '9', '--fresh-data']), /Unknown option "--fresh-data"/)
})

test('verify: the credential deny list, the browser command and the stop hint per platform', () => {
  assert.deepEqual(
    withoutCredentials({ GITHUB_TOKEN: 'x', SENTRY_AUTH_TOKEN: 'y', HOME: '/h', NODE_ENV: 'test' }),
    { GITHUB_TOKEN: '', SENTRY_AUTH_TOKEN: '' },
  )
  // Windows variable names ignore case, and names outside the prefixes still carry secrets.
  assert.deepEqual(
    withoutCredentials({ gh_token: 'g', DB_PASSWORD: 'p', NPM_AUTH: 'a', Path: '/bin' }),
    { gh_token: '', DB_PASSWORD: '', NPM_AUTH: '' },
  )
  assert.deepEqual(openCommand('win32', 'http://x'), ['cmd', ['/c', 'start', '', 'http://x']])
  assert.equal(openCommand('darwin', 'http://x')[0], 'open')
  assert.equal(stopHint('win32', 7), 'taskkill /PID 7 /T /F')
})

test('work.mjs run as a program reaches verify', () => {
  const result = spawnSync(
    process.execPath,
    [join(import.meta.dirname, '../../work.mjs'), 'verify', '999999', '--fresh-data', '--dry-run'],
    // A set GH_TOKEN skips app-token.mjs: CI has no App key, and the test must not need one.
    { encoding: 'utf8', timeout: 30_000, env: { ...process.env, GH_TOKEN: 'test-token' } },
  )

  assert.equal(result.status, 1)
  assert.match(result.stderr, /#999999 has no branch yet/)
})
