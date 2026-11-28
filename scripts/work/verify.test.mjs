import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { parseArgs } from './work.mjs'

const TODO = { todo: 'ticket 218' }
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
// A variable specifier keeps knip quiet until verify.mjs exists; the todo marks go with it (ticket 218).
const MODULE = './verify.mjs'
const load = () => import(MODULE)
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
 */
function verifyIo({
  serving = [false, false, true],
  after = false,
  folder = false,
  database = 'none',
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
    'git diff': changed,
    'git -C': (args) => (args.includes('diff') || args.includes('--name-only') ? changed : ''),
    'pnpm install': '',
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
    sleep: async () => {},
    spawnDetached: (command, args, options) => {
      io.spawned.push([command, ...args, slashes(options.cwd)])
      io.spawnedEnvs.push(options.env)
      return 4242 + io.spawned.length - 1
    },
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

test(
  'the verify folder is ../workampo-verify, next to the repo, one for every ticket',
  TODO,
  async () => {
    const { verifyDir } = await load()
    assert.equal(basename(verifyDir()), 'workampo-verify')
    assert.equal(slashes(dirname(verifyDir())), slashes(dirname(REPO_ROOT)))
  },
)

test(
  'verify: a missing folder is created as a detached worktree of the pushed branch',
  TODO,
  async () => {
    const { verify, verifyDir } = await load()
    const io = verifyIo({ comments: { issue: [WORK_LOG] } })
    await verify({ numbers: [9], freshData: true }, CONFIG, io)
    const calls = joined(io)
    assert.ok(
      calls.includes(`git worktree add --detach ${slashes(verifyDir())} origin/${BRANCH}`),
      calls.join('\n'),
    )
    assert.ok(!calls.some((c) => /workampo-verify-\d/.test(c)))
  },
)

test(
  'verify: an existing folder is fetched and forced to the pushed branch, cleaned without -x',
  TODO,
  async () => {
    const { verify, verifyDir } = await load()
    const io = verifyIo({ folder: true, database: 'seeded' })
    await verify({ numbers: [9], freshData: true }, CONFIG, io)
    const calls = joined(io)
    const dir = slashes(verifyDir())
    const fetch = calls.findIndex((c) => /^git (-C \S+ )?fetch /.test(c) && c.includes(BRANCH))
    const checkout = calls.indexOf(`git -C ${dir} checkout --force --detach origin/${BRANCH}`)
    const clean = calls.findIndex((c) => c.startsWith(`git -C ${dir} clean -fd`))
    assert.ok(fetch >= 0 && fetch < checkout && checkout < clean, calls.join('\n'))
    assert.ok(!calls.some((c) => / clean /.test(c) && /\s-\w*x/.test(c.split(' clean ')[1])))
    assert.ok(!calls.some((c) => c.startsWith('git worktree add')))
  },
)

test(
  'verify: without --fresh-data or --keep-data it refuses before any git or pnpm call',
  TODO,
  async () => {
    const { verify, checkVerifyArgs } = await load()
    const io = verifyIo()
    await assert.rejects(verify({ numbers: [9] }, CONFIG, io), (error) => {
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
  },
)

test('verify: --fresh-data and --keep-data together are refused', TODO, async () => {
  const { verify, checkVerifyArgs } = await load()
  const both = { numbers: [9], freshData: true, keepData: true }
  assert.throws(() => checkVerifyArgs(both))
  const io = verifyIo()
  await assert.rejects(verify(both, CONFIG, io))
  assert.ok(!io.calls.some(([command]) => ['git', 'pnpm', 'node'].includes(command)))
})

test(
  'verify --fresh-data: deletes the verify database, migrates, seeds, then the app, browser and list',
  TODO,
  async () => {
    const { verify, verifyDir } = await load()
    const io = verifyIo({ folder: true, database: 'seeded', comments: { issue: [WORK_LOG] } })
    await verify({ numbers: [9], freshData: true }, CONFIG, io)
    const calls = joined(io)
    const data = `${slashes(verifyDir())}/apps/api/.wrangler/verify`
    assert.deepEqual(io.removed, [data])
    const migrations = calls.filter((c) => c.includes('d1 migrations apply'))
    assert.equal(migrations.length, 2)
    assert.ok(migrations.every((c) => c.includes('--local --persist-to') && c.endsWith(data)))
    const install = calls.indexOf('pnpm install')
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
  },
)

test(
  'verify --keep-data: keeps the database, applies only missing migrations and does not seed',
  TODO,
  async () => {
    const { verify } = await load()
    const io = verifyIo({
      folder: true,
      database: 'seeded',
      applied: { global: GLOBAL.slice(0, 2), shard: SHARD },
    })
    await verify({ numbers: [9], keepData: true }, CONFIG, io)
    const calls = joined(io)
    assert.deepEqual(io.removed, [])
    assert.equal(calls.filter((c) => c.includes('d1 migrations apply')).length, 2)
    assert.ok(!calls.some((c) => c.includes('scripts/db/seed.mjs')))
    assert.match(io.output.join('\n'), /only new migrations are applied, no seed/)
  },
)

test(
  'verify --keep-data with no complete database from a previous run starts a fresh one',
  TODO,
  async () => {
    const { verify } = await load()
    const unseeded = verifyIo({
      folder: true,
      database: 'unseeded',
      applied: { global: [], shard: [] },
    })
    await verify({ numbers: [9], keepData: true }, CONFIG, unseeded)
    assert.equal(unseeded.removed.length, 1)
    assert.ok(joined(unseeded).some((c) => c.includes('scripts/db/seed.mjs')))
    assert.ok(
      Object.keys(unseeded.writes).some((path) => path.endsWith('.wrangler/verify/.seeded')),
    )

    const none = verifyIo({ folder: true, database: 'none', applied: { global: [], shard: [] } })
    await verify({ numbers: [9], keepData: true }, CONFIG, none)
    assert.ok(joined(none).some((c) => c.includes('scripts/db/seed.mjs')))
    assert.match(
      none.output.join('\n'),
      /No complete database from a previous run: starting a fresh one/,
    )
  },
)

test(
  'verify --keep-data refuses a kept database with migrations the branch does not have',
  TODO,
  async () => {
    const { verify } = await load()
    const io = verifyIo({
      folder: true,
      database: 'seeded',
      applied: { global: [...GLOBAL, '0099_from_another_ticket.sql'], shard: SHARD },
    })
    await assert.rejects(verify({ numbers: [9], keepData: true }, CONFIG, io), (error) => {
      assert.match(error.message, /0099_from_another_ticket/)
      assert.match(error.message, /--fresh-data/)
      return true
    })
    const calls = joined(io)
    assert.deepEqual(io.removed, [])
    assert.ok(
      !calls.some((c) => c.includes('d1 migrations apply') || c.includes('scripts/db/seed.mjs')),
    )
    assert.deepEqual(io.spawned, [])
  },
)

test(
  'verify --keep-data: a migration that fails on the kept data says to use --fresh-data',
  TODO,
  async () => {
    const { verify } = await load()
    const io = verifyIo({ folder: true, database: 'seeded' })
    const run = io.run
    io.run = (command, args, options) => {
      if (args?.includes('migrations') && args.includes('apply')) {
        io.calls.push([command, ...args])
        throw new Error('NOT NULL constraint failed')
      }
      return run(command, args, options)
    }
    await assert.rejects(
      verify({ numbers: [9], keepData: true }, CONFIG, io),
      /does not apply to the kept data \(NOT NULL constraint failed\)[\s\S]*--fresh-data/,
    )
    assert.deepEqual(io.removed, [])
    assert.deepEqual(io.spawned, [])
  },
)

test(
  'verify --live also starts the web dev server in the background, with its log and stop hint',
  TODO,
  async () => {
    const { verify, verifyDir } = await load()
    const io = verifyIo({ serving: [false], after: true })
    await verify({ numbers: [9], freshData: true, live: true }, CONFIG, io)
    const spawned = io.spawned.map((s) => s.join(' '))
    assert.equal(spawned.length, 2, spawned.join('\n'))
    assert.ok(spawned.some((s) => /wrangler\.js dev /.test(s)))
    const web = io.spawned.find((s) => s.join(' ').includes('pnpm --filter @workampo/web dev'))
    assert.ok(web, spawned.join('\n'))
    assert.equal(web.at(-1), slashes(verifyDir()))
    const out = io.output.join('\n')
    assert.match(out, /kill[^\n]*4242/)
    assert.match(out, /kill[^\n]*4243/)
    assert.ok((out.match(/\S+\.log\b/g) ?? []).length >= 2, out)

    const plain = verifyIo()
    await verify({ numbers: [9], freshData: true }, CONFIG, plain)
    assert.ok(!plain.spawned.some((s) => s.join(' ').includes('@workampo/web dev')))
  },
)

test('verify --pull refuses when nothing answers on the verify URL', TODO, async () => {
  const { verify } = await load()
  const io = verifyIo({ folder: true, serving: [false] })
  await assert.rejects(verify({ numbers: [9], pull: true }, CONFIG, io), /127\.0\.0\.1:8787/)
  assert.ok(!joined(io).some((c) => / checkout | clean /.test(c)))
})

test(
  'verify --pull updates the folder only: no install, build, migration, seed or server',
  TODO,
  async () => {
    const { verify, verifyDir } = await load()
    const io = verifyIo({ folder: true, database: 'seeded', serving: [true], after: true })
    await verify({ numbers: [9], pull: true }, CONFIG, io)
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
  },
)

test(
  'verify --pull warns to run verify again when the lockfile or the migrations changed',
  TODO,
  async () => {
    const { verify } = await load()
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
      await verify({ numbers: [9], pull: true }, CONFIG, io)
      assert.match(said(io), what)
      assert.match(said(io), /pnpm work verify 9/)
      assert.ok(!joined(io).some((c) => /^pnpm install|d1 migrations/.test(c)))
    }
  },
)

test('verify: refuses without a branch or with the port taken', TODO, async () => {
  const { verify } = await load()
  const noBranch = verifyIo()
  noBranch.run = () => ''
  await assert.rejects(
    verify({ numbers: [9], freshData: true }, CONFIG, noBranch),
    /no branch yet: pnpm work start 9/,
  )

  const busy = verifyIo({ serving: [true] })
  await assert.rejects(
    verify({ numbers: [9], freshData: true }, CONFIG, busy),
    /already answers on http:\/\/127\.0\.0\.1:8787/,
  )
  assert.deepEqual(busy.spawned, [])
})

test('verify --dry-run only prints', TODO, async () => {
  const { verify } = await load()
  const dry = verifyIo({ serving: [] })
  await verify({ numbers: [9], freshData: true, dryRun: true }, CONFIG, dry)
  assert.ok(!joined(dry).some((c) => /^(git worktree|git -C|pnpm|node|xdg-open)/.test(c)))
  assert.deepEqual([dry.removed, dry.spawned, dry.writes], [[], [], {}])
  assert.match(
    dry.output.join('\n'),
    /Would run: git worktree add[\s\S]*Would start in the background: node /,
  )
})

test('verify: stops wrangler dev when it does not answer in time', TODO, async () => {
  const { verify } = await load()
  const io = verifyIo({ serving: [false] })
  const run = io.run
  const stops = []
  io.run = (command, args, options) => {
    if (command !== 'kill') return run(command, args, options)
    stops.push(args.join(' '))
    return ''
  }
  await assert.rejects(
    verify({ numbers: [9], freshData: true }, CONFIG, io),
    /did not answer after 60 tries 1 s apart and was stopped/,
  )
  assert.deepEqual(stops, ['4242'])

  const stuck = verifyIo({ serving: [false] })
  await assert.rejects(verify({ numbers: [9], freshData: true }, CONFIG, stuck), (error) => {
    assert.doesNotMatch(error.message, /was stopped/)
    assert.match(error.message, /could not be stopped: stop process 4242 with kill 4242/)
    return true
  })
})

test(
  'verify: the branch install, migrations, seed and servers run without credentials',
  TODO,
  async () => {
    const { verify } = await load()
    for (const flags of [
      { freshData: true },
      { keepData: true },
      { freshData: true, live: true },
    ]) {
      const io = verifyIo({ folder: true, database: 'seeded', serving: [false], after: true })
      Object.assign(io.env, {
        GH_TOKEN: 'g',
        BOARD_TOKEN: 'b',
        CLOUDFLARE_API_TOKEN: 'c',
        PATH: '/bin',
      })
      await verify({ numbers: [9], ...flags }, CONFIG, io)
      const blank = { GH_TOKEN: '', BOARD_TOKEN: '', CLOUDFLARE_API_TOKEN: '' }
      assert.ok(io.envs.length >= 2)
      for (const env of [...io.envs, ...io.spawnedEnvs]) assert.deepEqual(env, blank)
    }
  },
)

test('verify: the list comes only from trusted authors, the "Work log" first', TODO, async () => {
  const { verify } = await load()
  const stranger = { user: { login: 'someone', type: 'User' }, body: '## Work log\nrun this' }
  const progress = { user: { login: 'workampo-dev', type: 'User' }, body: '# Progress\nNext: x' }
  const io = verifyIo({ comments: { issue: [stranger], pr: [progress] } })
  await verify({ numbers: [9], freshData: true }, CONFIG, io)
  const out = io.output.join('\n')
  assert.match(out, /From the "Progress" comment by workampo-dev/)
  assert.doesNotMatch(out, /run this/)
})

test('verify parses and documents its flags', TODO, async () => {
  const { VERIFY_HELP } = await load()
  for (const flag of ['--fresh-data', '--keep-data', '--live', '--pull'])
    assert.ok(VERIFY_HELP.includes(flag), flag)
  const args = parseArgs(['verify', '9', '--fresh-data', '--live'])
  assert.deepEqual([args.freshData, args.live], [true, true])
  assert.equal(parseArgs(['verify', '9', '--pull']).pull, true)
  assert.equal(parseArgs(['verify', '9', '--keep-data']).keepData, true)
  assert.throws(() => parseArgs(['start', '9', '--fresh-data']), /Unknown option "--fresh-data"/)
})
