// Over 300 lines: every case drives one fake machine (verifyIo); a split would move it to a shared module.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { basename, dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import {
  checkVerifyArgs,
  openCommand,
  stopHint,
  VERIFY_HELP,
  verify,
  verifyDir,
  withoutCredentials,
} from './verify.mjs'
import { parseArgs } from './work-args.mjs'

const CONFIG = {
  github: {
    organization: 'worKampo',
    repository: 'worKampo/workampo',
    account: 'workampo-dev',
    commitEmail: '1+workampo-dev@users.noreply.github.com',
    agentsApp: { name: 'workampo-agents' },
  },
}
const BRANCH = 'feature/9-automation'
const REPO_ROOT = resolve(import.meta.dirname, '..', '..')
const WORK_LOG = {
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  body: '## Work log\n- [ ] Open /health',
}
const GLOBAL = ['0000_create_users.sql', '0001_create_identities.sql', '0002_create_sessions.sql']
const SHARD = ['0000_create_units.sql']

const slashes = (path) => path.replaceAll('\\', '/')
const joined = (io) => io.calls.map((call) => slashes(call.join(' ')))
const said = (io) => [...io.output, ...io.warnings].join('\n')

// Serves `gh api repos/<repo>/issues/<n>/comments --paginate --jq .[]`.
const commentsOf = (items) => (args) =>
  (items.find((item) => args[1].includes(`/issues/${item.number}/`))?.comments ?? [])
    .map((comment) => JSON.stringify(comment))
    .join('\n')

/**
 * folder: ../workampo-verify exists. database: 'none', 'seeded' or 'unseeded'.
 * applied: migration names in the kept database, answered to `wrangler d1 execute`.
 * changed: files that differ between the folder and the pushed branch (--pull).
 * serving: answers of isServing in order, then `after`.
 * listening: ports isListening reports as taken.
 * running: the ticket marker of the last full run, or null when there is none.
 */
function verifyIo({
  serving = [false, true],
  after = false,
  listening = [],
  folder = false,
  database = 'none',
  running = { number: 9, branch: BRANCH },
  applied = { global: GLOBAL, shard: SHARD },
  changed = '',
  comments = {},
} = {}) {
  const calls = []
  const envs = []
  const output = []
  const warnings = []
  const writes = {}
  const branchMigrations = [
    ...GLOBAL.map((name) => `workampo-verify/packages/db/migrations/global.d1/${name}`),
    ...SHARD.map((name) => `workampo-verify/packages/db/migrations/shard.d1/${name}`),
  ]
  const responses = {
    'git for-each-ref': `${BRANCH}\n`,
    'git fetch': '',
    'git rev-parse': 'abc123\n',
    'git worktree add': '',
    'git worktree prune': '',
    'git diff': changed,
    'git -C': (args) => (args.includes('diff') || args.includes('--name-only') ? changed : ''),
    'pnpm install --config.confirm-modules-purge=false': '',
    'pnpm --filter @workampo/web build': '',
    node: (args) => {
      if (!args.includes('execute')) return ''
      const names = /shard/i.test(args.join(' ')) ? applied.shard : applied.global
      return JSON.stringify([
        { results: names.map((name, id) => ({ id, name, applied_at: '2026-11-17 10:00:00' })) },
      ])
    },
    cmd: '',
    'xdg-open': '',
    'gh pr list': [{ number: 30 }],
    'gh api repos/worKampo/workampo/issues/': commentsOf([
      { number: 9, comments: comments.issue ?? [] },
      { number: 30, comments: comments.pr ?? [] },
    ]),
  }
  const answers = [...serving]
  const io = {
    env: {},
    platform: 'linux',
    calls,
    envs,
    output,
    warnings,
    writes,
    removed: [],
    spawned: [],
    spawnedEnvs: [],
    isInteractive: false,
    log: (text) => output.push(text),
    warn: (text) => warnings.push(text),
    now: () => new Date('2026-11-18T10:42:00Z'),
    exists: (path) => {
      const p = slashes(path)
      if (p.endsWith('/workampo-verify')) return folder
      if (p.endsWith('.wrangler/verify/.seeded')) return database === 'seeded'
      if (p.endsWith('.wrangler/verify')) return database !== 'none'
      return folder
    },
    readFile: (path) => {
      if (running && slashes(path).endsWith('.wrangler/verify/.ticket'))
        return JSON.stringify(running)
      throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' })
    },
    writeFile: (path, text) => {
      writes[slashes(path)] = text
    },
    list: (dir) =>
      branchMigrations.flatMap((name) => {
        const parts = name.split('/')
        for (let i = parts.length - 1; i > 0; i--)
          if (slashes(dir).endsWith(parts.slice(0, i).join('/'))) return [parts.slice(i).join('/')]
        return []
      }),
    remove: (path) => io.removed.push(slashes(path)),
    isServing: async () => (answers.length > 0 ? answers.shift() : after),
    isListening: async (port) => listening.includes(port),
    sleep: async () => {},
    // biome-ignore lint/complexity/useMaxParams: the signature is spawn's (command, args, options).
    spawnDetached: (command, args, options) => {
      io.spawned.push([command, ...args, options.cwd].map(slashes))
      io.spawnedEnvs.push(options.env)
      return 4242 + io.spawned.length - 1
    },
    // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
    run: (command, args, options) => {
      calls.push([command, ...args])
      if (options?.env) envs.push(options.env)
      const key = [command, ...args].join(' ')
      const match = Object.keys(responses)
        .filter((prefix) => key.startsWith(prefix))
        .sort((a, b) => b.length - a.length)[0]
      if (match === undefined) throw new Error(`unexpected ${key}`)
      let value = responses[match]
      if (typeof value === 'function') value = value(args)
      if (value instanceof Error) throw value
      return typeof value === 'string' ? value : JSON.stringify(value)
    },
  }
  return io
}

test('the verify folder is ../workampo-verify, next to the repo, one for every ticket', async () => {
  assert.equal(basename(verifyDir()), 'workampo-verify')
  assert.equal(slashes(dirname(verifyDir())), slashes(dirname(REPO_ROOT)))
})

test('verify: a missing folder is created as a detached worktree of the pushed branch', async () => {
  const io = verifyIo({ comments: { issue: [WORK_LOG] } })
  await verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG })
  const calls = joined(io)
  assert.ok(
    calls.includes(`git worktree add --detach ${slashes(verifyDir())} origin/${BRANCH}`),
    calls.join('\n'),
  )
  assert.ok(!calls.some((c) => /workampo-verify-\d/.test(c)))
})

test('verify: a missing folder still registered as a worktree is pruned before it is added', async () => {
  const io = verifyIo()
  await verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG })
  const calls = joined(io)
  const prune = calls.indexOf('git worktree prune')
  const add = calls.findIndex((c) => c.startsWith('git worktree add'))
  assert.ok(prune >= 0 && prune < add, calls.join('\n'))
})

test('verify: an existing folder is fetched and forced to the pushed branch, cleaned without -x', async () => {
  const io = verifyIo({ folder: true, database: 'seeded' })
  await verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG })
  const calls = joined(io)
  const dir = slashes(verifyDir())
  const fetch = calls.findIndex((c) => /^git (-C \S+ )?fetch /.test(c) && c.includes(BRANCH))
  const checkout = calls.indexOf(`git -C ${dir} checkout --force --detach origin/${BRANCH}`)
  const clean = calls.findIndex((c) => c.startsWith(`git -C ${dir} clean -fd`))
  assert.ok(fetch >= 0 && fetch < checkout && checkout < clean, calls.join('\n'))
  assert.ok(!calls.some((c) => / clean /.test(c) && /\s-\w*x/.test(c.split(' clean ')[1])))
  assert.ok(!calls.some((c) => c.startsWith('git worktree add')))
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

test('verify --fresh-data: deletes the verify database, migrates, seeds, then the app, browser and list', async () => {
  const io = verifyIo({ folder: true, database: 'seeded', comments: { issue: [WORK_LOG] } })
  await verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG })
  const calls = joined(io)
  const data = `${slashes(verifyDir())}/apps/api/.wrangler/verify`
  assert.deepEqual(io.removed, [data])
  const migrations = calls.filter((c) => c.includes('d1 migrations apply'))
  assert.equal(migrations.length, 2)
  assert.ok(migrations.every((c) => c.includes('--local --persist-to') && c.endsWith(data)))
  const install = calls.indexOf('pnpm install --config.confirm-modules-purge=false')
  const webBuild = calls.indexOf('pnpm --filter @workampo/web build')
  const seed = calls.findIndex((c) => c.includes('scripts/db/seed.mjs --persist-to'))
  assert.ok(install >= 0 && install < webBuild && webBuild < seed, calls.join('\n'))
  assert.ok(Object.keys(io.writes).some((path) => path.endsWith('.wrangler/verify/.seeded')))
  assert.equal(io.spawned.length, 1)
  assert.match(
    io.spawned[0].join(' '),
    /wrangler\.js dev --local --ip 127\.0\.0\.1 --port 8787 --persist-to .*\.wrangler\/verify/,
  )
  assert.ok(calls.includes('xdg-open http://127.0.0.1:8787/health'))
  const out = io.output.join('\n')
  assert.match(out, /Stop it with: kill 4242/)
  assert.match(out, /From the "Work log" comment by workampo-agents\[bot\]:[\s\S]*Open \/health/)
})

test('verify --keep-data: keeps the database, applies only missing migrations and does not seed', async () => {
  const io = verifyIo({
    folder: true,
    database: 'seeded',
    applied: { global: GLOBAL.slice(0, 2), shard: SHARD },
  })
  await verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG })
  const calls = joined(io)
  assert.deepEqual(io.removed, [])
  assert.equal(calls.filter((c) => c.includes('d1 migrations apply')).length, 2)
  assert.ok(!calls.some((c) => c.includes('scripts/db/seed.mjs')))
  assert.match(io.output.join('\n'), /only new migrations are applied, no seed/)
})

test('verify --keep-data with no complete database from a previous run refuses and says to use --fresh-data', async () => {
  for (const database of ['unseeded', 'none']) {
    const io = verifyIo({ folder: true, database, applied: { global: [], shard: [] } })
    await assert.rejects(
      verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
      (error) => {
        assert.match(error.message, /No complete database/)
        assert.match(error.message, /pnpm work verify 9 --fresh-data/)
        return true
      },
    )
    const beyondBranchLookup = joined(io).filter((c) => !/^git (for-each-ref|show) /.test(c))
    assert.deepEqual([beyondBranchLookup, io.removed, io.spawned, io.writes], [[], [], [], {}])
  }
})

test('verify --keep-data refuses a kept database with migrations the branch does not have', async () => {
  const io = verifyIo({
    folder: true,
    database: 'seeded',
    applied: { global: [...GLOBAL, '0099_from_another_ticket.sql'], shard: SHARD },
  })
  await assert.rejects(
    verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
    (error) => {
      assert.match(error.message, /0099_from_another_ticket/)
      assert.match(error.message, /--fresh-data/)
      return true
    },
  )
  const calls = joined(io)
  assert.deepEqual(io.removed, [])
  assert.ok(
    !calls.some((c) => c.includes('d1 migrations apply') || c.includes('scripts/db/seed.mjs')),
  )
  assert.deepEqual(io.spawned, [])
})

test('verify --keep-data: a migration that fails on the kept data says to use --fresh-data', async () => {
  const io = verifyIo({ folder: true, database: 'seeded' })
  const run = io.run
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  io.run = (command, args, options) => {
    if (args?.includes('migrations') && args.includes('apply')) {
      io.calls.push([command, ...args])
      throw new Error('NOT NULL constraint failed')
    }
    return run(command, args, options)
  }
  await assert.rejects(
    verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
    /does not apply to the kept data \(NOT NULL constraint failed\)[\s\S]*--fresh-data/,
  )
  assert.deepEqual(io.removed, [])
  assert.deepEqual(io.spawned, [])
})

test('verify --live also starts the web dev server in the background, with its log and stop hint', async () => {
  const io = verifyIo({ serving: [], after: true })
  await verify(io, { args: { numbers: [9], freshData: true, live: true }, config: CONFIG })
  const spawned = io.spawned.map((s) => s.join(' '))
  assert.equal(spawned.length, 2, spawned.join('\n'))
  assert.ok(spawned.some((s) => /wrangler\.js dev /.test(s)))
  // --strictPort: Vite never moves to another port, where the wait would accept another server.
  const web = io.spawned.find((s) =>
    s.join(' ').includes('pnpm --filter @workampo/web dev --strictPort'),
  )
  assert.ok(web, spawned.join('\n'))
  assert.equal(web.at(-1), slashes(verifyDir()))
  const out = io.output.join('\n')
  assert.match(out, /kill[^\n]*4242/)
  assert.match(out, /kill[^\n]*4243/)
  assert.ok((out.match(/\S+\.log\b/g) ?? []).length >= 2, out)

  const plain = verifyIo()
  await verify(plain, { args: { numbers: [9], freshData: true }, config: CONFIG })
  assert.ok(!plain.spawned.some((s) => s.join(' ').includes('@workampo/web dev')))
})

test('verify --pull refuses when nothing answers on the verify URL', async () => {
  const io = verifyIo({ folder: true, serving: [false] })
  await assert.rejects(
    verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
    /127\.0\.0\.1:8787/,
  )
  assert.ok(!joined(io).some((c) => / checkout | clean /.test(c)))
})

test('verify --pull updates the folder only: no install, build, migration, seed or server', async () => {
  const io = verifyIo({ folder: true, database: 'seeded', serving: [true], after: true })
  await verify(io, { args: { numbers: [9], pull: true }, config: CONFIG })
  const calls = joined(io)
  const dir = slashes(verifyDir())
  const fetch = calls.findIndex((c) => /^git (-C \S+ )?fetch /.test(c) && c.includes(BRANCH))
  const checkout = calls.indexOf(`git -C ${dir} checkout --force --detach origin/${BRANCH}`)
  const clean = calls.findIndex((c) => c.startsWith(`git -C ${dir} clean -fd`))
  assert.ok(fetch >= 0 && fetch < checkout && checkout < clean, calls.join('\n'))
  assert.ok(
    !calls.some((c) => /^pnpm |d1 migrations|d1 execute|seed\.mjs|worktree add/.test(c)),
    calls.join('\n'),
  )
  assert.deepEqual([io.removed, io.spawned, io.writes], [[], [], {}])
  assert.doesNotMatch(said(io), /pnpm work verify 9 --(fresh|keep)-data/)
})

test('verify --pull refuses when the running check is another ticket or unknown', async () => {
  for (const running of [
    { number: 12, branch: 'feature/12-invite-by-email' },
    { number: 9, branch: 'feature/9-old-name' },
    null,
  ]) {
    const io = verifyIo({ folder: true, database: 'seeded', serving: [true], after: true, running })
    await assert.rejects(
      verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
      (error) => {
        assert.match(error.message, running ? new RegExp(`#${running.number} on`) : /unknown/)
        assert.match(error.message, /pnpm work verify 9 --fresh-data or --keep-data/)
        return true
      },
    )
    assert.ok(!joined(io).some((c) => / checkout | clean /.test(c)))
  }
})

test('a full verify run records its ticket and branch for --pull', async () => {
  const io = verifyIo({ folder: true, database: 'seeded' })
  await verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG })
  const marker = Object.entries(io.writes).find(([path]) =>
    path.endsWith('apps/api/.wrangler/verify/.ticket'),
  )
  assert.deepEqual(JSON.parse(marker[1]), { number: 9, branch: BRANCH })
})

test('verify --pull warns to run verify again when the lockfile or the migrations changed', async () => {
  for (const [changed, what] of [
    ['pnpm-lock.yaml\n', /pnpm-lock\.yaml|lockfile/i],
    ['packages/db/migrations/global.d1/0012_add_x.sql\n', /migration/i],
  ]) {
    const io = verifyIo({
      folder: true,
      database: 'seeded',
      serving: [true],
      after: true,
      changed,
    })
    await verify(io, { args: { numbers: [9], pull: true }, config: CONFIG })
    assert.match(said(io), what)
    assert.match(said(io), /pnpm work verify 9/)
    assert.ok(!joined(io).some((c) => /^pnpm install|d1 migrations/.test(c)))
  }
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
    const busy = verifyIo({ folder: true, database: 'seeded', listening: [port] })
    await assert.rejects(
      verify(busy, { args: { numbers: [9], freshData: true, ...flags }, config: CONFIG }),
      message,
    )
    assert.ok(
      !joined(busy).some((c) => /^(git (worktree|-C|fetch)|pnpm|node)/.test(c)),
      joined(busy).join('\n'),
    )
    assert.deepEqual([busy.spawned, busy.removed], [[], []])
  }
})

test('verify --dry-run only prints', async () => {
  const dry = verifyIo({ serving: [] })
  await verify(dry, { args: { numbers: [9], freshData: true, dryRun: true }, config: CONFIG })
  assert.ok(!joined(dry).some((c) => /^(git worktree|git -C|pnpm|node|xdg-open)/.test(c)))
  assert.deepEqual([dry.removed, dry.spawned, dry.writes], [[], [], {}])
  assert.match(
    dry.output.join('\n'),
    /Would run: git worktree add[\s\S]*Would start in the background: node /,
  )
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
    const io = verifyIo({ folder: true, database: 'seeded', serving: [], after: true })
    Object.assign(io.env, {
      GH_TOKEN: 'g',
      BOARD_TOKEN: 'b',
      CLOUDFLARE_API_TOKEN: 'c',
      PATH: '/bin',
    })
    await verify(io, { args: { numbers: [9], ...flags }, config: CONFIG })
    const blank = { GH_TOKEN: '', BOARD_TOKEN: '', CLOUDFLARE_API_TOKEN: '' }
    assert.ok(io.envs.length >= 2)
    for (const env of [...io.envs, ...io.spawnedEnvs]) assert.deepEqual(env, blank)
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

test('verify parses and documents its flags', async () => {
  for (const flag of ['--fresh-data', '--keep-data', '--live', '--pull'])
    assert.ok(VERIFY_HELP.includes(flag), flag)
  const args = parseArgs(['verify', '9', '--fresh-data', '--live'])
  assert.deepEqual([args.freshData, args.live], [true, true])
  assert.equal(parseArgs(['verify', '9', '--pull']).pull, true)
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
    [join(import.meta.dirname, 'work.mjs'), 'verify', '999999', '--fresh-data', '--dry-run'],
    { encoding: 'utf8', timeout: 30_000 },
  )

  assert.equal(result.status, 1)
  assert.match(result.stderr, /#999999 has no branch yet/)
})
