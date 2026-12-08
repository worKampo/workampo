// Over 300 lines: every case drives one fake machine (verifyIo); a split would move it to a shared module.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { test } from 'node:test'
import { CONFIG } from '../test-support/fixtures.mjs'
import { HELP, parseArgs } from '../work-args.mjs'
import { MAIN, slashes, TICKET_DIR } from '../work-test-support.mjs'
import { openCommand, stopHint, withoutCredentials } from './serve.mjs'
import { checkVerifyArgs, RUN_HELP, run, VERIFY_HELP, verify } from './verify.mjs'

const BRANCH = 'feature/9-automation'
const HEAD = 'abc1230000000000000000000000000000000000'
const OLDER = 'def4560000000000000000000000000000000000'
const TICKET = slashes(TICKET_DIR)
const DATA = `${TICKET}/apps/api/.wrangler/verify`
const MARK = `${slashes(MAIN)}/.git/workampo-check.json`
const WORK_LOG = {
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  body: '## Work log\n- [ ] Open /health',
}
const GLOBAL = ['0000_create_users.sql', '0001_create_identities.sql', '0002_create_sessions.sql']
const SHARD = ['0000_create_units.sql']

const joined = (io) => io.calls.map((call) => slashes(call.join(' ')))
const said = (io) => [...io.output, ...io.warnings].join('\n')
// verify never creates, switches or resets the ticket folder.
const movesFolder = (io) =>
  joined(io).filter((c) => /^git (-C \S+ )?(worktree add|checkout|clean|switch|reset)( |$)/.test(c))

// Serves `gh api repos/<repo>/issues/<n>/comments --paginate --jq .[]`.
const commentsOf = (items) => (args) =>
  (items.find((item) => args[1].includes(`/issues/${item.number}/`))?.comments ?? [])
    .map((comment) => JSON.stringify(comment))
    .join('\n')

/**
 * The `ticket` folder (TICKET_DIR): folder (exists), folderBranch, dirty (`status --porcelain`),
 * head (its HEAD) and remote (origin/<branch>; pushed false: the branch is not on origin).
 * database: 'none', 'seeded' or 'unseeded'.
 * applied: migration names in the kept database, answered to `wrangler d1 execute`.
 * changed: files that differ between the mark's commit and HEAD (--pull).
 * serving: answers of isServing in order, then `after`.
 * listening: ports isListening reports as taken.
 * running: the check mark of the last full run (in the shared git folder), or null when there is none.
 * toplevel: the folder `pnpm work run` is launched from.
 */
function verifyIo({
  serving = [false, true],
  after = false,
  listening = [],
  folder = true,
  folderBranch = BRANCH,
  dirty = '',
  dirtyLater = null,
  fetchFails = false,
  head = HEAD,
  remote = HEAD,
  pushed = true,
  database = 'none',
  running = { number: 9, branch: BRANCH, commit: OLDER, dir: TICKET },
  applied = { global: GLOBAL, shard: SHARD },
  changed = '',
  comments = {},
  toplevel = TICKET,
} = {}) {
  const calls = []
  const envs = []
  const output = []
  const warnings = []
  const writes = {}
  const branchMigrations = [
    ...GLOBAL.map((name) => `${TICKET}/packages/db/migrations/global.d1/${name}`),
    ...SHARD.map((name) => `${TICKET}/packages/db/migrations/shard.d1/${name}`),
  ]
  const remoteRef = (arg) => arg.replace(/^refs\/remotes\//, '') === `origin/${BRANCH}`
  let statuses = 0
  const git = (args) => {
    const line = slashes(args.join(' '))
    if (/(^| )fetch /.test(line) && fetchFails)
      throw new Error('fatal: unable to access the remote')
    if (line.includes('--git-common-dir')) return `${slashes(MAIN)}/.git\n`
    if (line.includes('--show-toplevel')) return `${toplevel}\n`
    if (line.startsWith(`-C ${TICKET}`) && !folder)
      throw new Error(`fatal: cannot change to '${TICKET}': No such file or directory`)
    if (line.startsWith('for-each-ref')) return `${BRANCH}\n`
    if (/(^| )fetch /.test(line) && !pushed)
      throw new Error(`fatal: couldn't find remote ref ${BRANCH}`)
    if (/(^| )ls-remote /.test(line)) return pushed ? `${remote}\trefs/heads/${BRANCH}\n` : ''
    if (line.includes('branch --show-current')) return `${folderBranch}\n`
    if (line.includes('status --porcelain'))
      return ++statuses > 1 && dirtyLater !== null ? dirtyLater : dirty
    if (line.includes('worktree list'))
      return folder
        ? `worktree ${slashes(MAIN)}\nHEAD ${OLDER}\nbranch refs/heads/master\n\nworktree ${TICKET}\nHEAD ${head}\nbranch refs/heads/${folderBranch}\n`
        : `worktree ${slashes(MAIN)}\nHEAD ${OLDER}\nbranch refs/heads/master\n`
    if (/(^| )rev-parse /.test(line)) {
      const refs = args.slice(args.indexOf('rev-parse') + 1).filter((a) => !a.startsWith('-'))
      return refs
        .map((ref) => {
          if (!remoteRef(ref) && !ref.endsWith('@{u}') && !ref.endsWith('@{upstream}')) return head
          if (!pushed) throw new Error(`fatal: ambiguous argument 'origin/${BRANCH}'`)
          return remote
        })
        .map((sha) => `${sha}\n`)
        .join('')
    }
    if (/(^| )diff /.test(line)) return changed
    return ''
  }
  const responses = {
    git,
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
      if (p.endsWith('workspace.local.yaml')) return false
      if (p.endsWith('.wrangler/verify/.seeded')) return folder && database === 'seeded'
      if (p.endsWith('.wrangler/verify')) return folder && database !== 'none'
      if (p === TICKET || p.startsWith(`${TICKET}/`)) return folder
      return false
    },
    readFile: (path) => {
      if (running && slashes(path) === MARK) return JSON.stringify(running)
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
    spawnDetached: (command, options) => {
      io.spawned.push([command, ...options.args, options.cwd].map(slashes))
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

// Nothing ran: no install, build, migration, seed, server, delete or write.
const untouched = (io) => {
  assert.ok(
    !io.calls.some(([command]) => ['pnpm', 'node'].includes(command)),
    joined(io).join('\n'),
  )
  assert.deepEqual([io.removed, io.spawned, io.writes], [[], [], {}])
  assert.deepEqual(movesFolder(io), [])
}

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
    /Would run: git fetch origin feature\/9-automation \(comparing with the last fetched one\)/,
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

test('verify --fresh-data: deletes the verify database, migrates, seeds, then the app, its URL and list', async () => {
  const io = verifyIo({ database: 'seeded', comments: { issue: [WORK_LOG] } })
  await verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG })
  const calls = joined(io)
  assert.deepEqual(io.removed, [DATA])
  const migrations = calls.filter((c) => c.includes('d1 migrations apply'))
  assert.equal(migrations.length, 2)
  assert.ok(migrations.every((c) => c.includes('--local --persist-to') && c.endsWith(DATA)))
  const install = calls.indexOf('pnpm install --config.confirm-modules-purge=false')
  const webBuild = calls.indexOf('pnpm --filter @workampo/web build')
  const seed = calls.findIndex((c) => c.includes('scripts/db/seed.mjs --persist-to'))
  assert.ok(install >= 0 && install < webBuild && webBuild < seed, calls.join('\n'))
  assert.ok(Object.keys(io.writes).some((path) => path === `${DATA}/.seeded`))
  assert.equal(io.spawned.length, 1)
  assert.match(
    io.spawned[0].join(' '),
    /wrangler\.js dev --local --ip 127\.0\.0\.1 --port 8787 --persist-to .*\.wrangler\/verify/,
  )
  assert.ok(!calls.some((c) => c.startsWith('xdg-open')), 'no browser by default')
  const out = io.output.join('\n')
  assert.match(out, /Open the app at http:\/\/127\.0\.0\.1:8787\/$/m)
  assert.match(out, /Stop it with: kill 4242/)
  assert.match(out, /From the "Work log" comment by workampo-agents\[bot\]:[\s\S]*Open \/health/)
})

test('verify and run: --open opens the app, never /health; --live opens Vite', async () => {
  const opened = (io) => joined(io).filter((c) => c.startsWith('xdg-open'))
  const cases = [
    [
      { open: true },
      ['xdg-open http://127.0.0.1:8787/'],
      /Open the app at http:\/\/127\.0\.0\.1:8787\/$/m,
    ],
    [
      { open: true, live: true },
      ['xdg-open http://localhost:5173'],
      /Open the app at http:\/\/localhost:5173$/m,
    ],
    [{ live: true }, [], /Open the app at http:\/\/localhost:5173$/m],
  ]
  for (const [flags, expected, printed] of cases) {
    const io = verifyIo({ serving: [], after: true })
    await verify(io, { args: { numbers: [9], freshData: true, ...flags }, config: CONFIG })
    assert.deepEqual(opened(io), expected)
    assert.match(io.output.join('\n'), printed)

    const again = verifyIo({ serving: [], after: true })
    await run(again, runArgs({ freshData: true, ...flags }))
    assert.deepEqual(opened(again), expected)
    assert.match(again.output.join('\n'), printed)
  }
  const dry = verifyIo({ serving: [] })
  await verify(dry, {
    args: { numbers: [9], freshData: true, dryRun: true, open: true },
    config: CONFIG,
  })
  assert.match(dry.output.join('\n'), /Would run: xdg-open http:\/\/127\.0\.0\.1:8787\/$/m)
})

test('verify --keep-data: keeps the database, applies only missing migrations and does not seed', async () => {
  const io = verifyIo({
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

test('verify --keep-data keeps the database of another ticket: the mark is not a refusal', async () => {
  const io = verifyIo({
    database: 'seeded',
    running: { number: 12, branch: 'feature/12-invite-by-email', commit: OLDER, dir: TICKET },
  })
  await verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG })
  assert.deepEqual(io.removed, [])
  assert.ok(!joined(io).some((c) => c.includes('scripts/db/seed.mjs')))
  assert.equal(io.spawned.length, 1)
  assert.deepEqual(JSON.parse(io.writes[MARK]), {
    number: 9,
    branch: BRANCH,
    commit: HEAD,
    dir: TICKET_DIR,
  })
  assert.deepEqual(movesFolder(io), [])
})

test('verify --keep-data with no complete database from a previous run refuses and says to use --fresh-data', async () => {
  for (const database of ['unseeded', 'none']) {
    const io = verifyIo({ database, applied: { global: [], shard: [] } })
    await assert.rejects(
      verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
      (error) => {
        assert.match(error.message, /No complete database/)
        assert.match(error.message, /pnpm work verify 9 --fresh-data/)
        return true
      },
    )
    untouched(io)
  }
})

test('verify --keep-data refuses a kept database with migrations the branch does not have', async () => {
  const io = verifyIo({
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
  const io = verifyIo({ database: 'seeded' })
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
  assert.equal(web.at(-1), TICKET)
  const out = io.output.join('\n')
  assert.match(out, /kill[^\n]*4242/)
  assert.match(out, /kill[^\n]*4243/)
  assert.ok((out.match(/\S+\.log\b/g) ?? []).length >= 2, out)

  const plain = verifyIo()
  await verify(plain, { args: { numbers: [9], freshData: true }, config: CONFIG })
  assert.ok(!plain.spawned.some((s) => s.join(' ').includes('@workampo/web dev')))
})

test('verify --pull refuses when nothing answers on the verify URL', async () => {
  const io = verifyIo({ serving: [false] })
  await assert.rejects(
    verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
    /127\.0\.0\.1:8787/,
  )
  assert.deepEqual(movesFolder(io), [])
})

test('verify --pull checks the folder only: nothing to check out, no install, build, migration, seed or server', async () => {
  const io = verifyIo({ database: 'seeded', serving: [true], after: true })
  await verify(io, { args: { numbers: [9], pull: true }, config: CONFIG })
  const calls = joined(io)
  assert.ok(
    !calls.some((c) => /^pnpm |d1 migrations|d1 execute|seed\.mjs/.test(c)),
    calls.join('\n'),
  )
  assert.deepEqual(movesFolder(io), [])
  assert.deepEqual([io.removed, io.spawned, io.writes], [[], [], {}])
  assert.doesNotMatch(said(io), /pnpm work verify 9 --(fresh|keep)-data/)
})

for (const [name, state, message] of [
  ['uncommitted changes', { dirty: ' M a.ts\n' }, /uncommitted/],
  ['commits not pushed', { remote: OLDER }, /push|pull/i],
  ['a branch not pushed', { pushed: false }, /push/i],
  ['another branch', { folderBranch: 'feature/12-other' }, /feature\/12-other/],
])
  test(`verify --pull refuses a ticket folder with ${name}`, async () => {
    const io = verifyIo({ database: 'seeded', serving: [true], after: true, ...state })
    await assert.rejects(
      verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
      message,
    )
    untouched(io)
  })

test('verify --pull refuses when the running check is another ticket or unknown', async () => {
  for (const running of [
    { number: 12, branch: 'feature/12-invite-by-email', commit: OLDER, dir: TICKET },
    { number: 9, branch: 'feature/9-old-name', commit: OLDER, dir: TICKET },
    null,
  ]) {
    const io = verifyIo({ database: 'seeded', serving: [true], after: true, running })
    await assert.rejects(
      verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
      (error) => {
        assert.match(error.message, running ? new RegExp(`#${running.number} on`) : /unknown/)
        assert.match(error.message, /pnpm work verify 9 --fresh-data or --keep-data/)
        return true
      },
    )
    assert.deepEqual(movesFolder(io), [])
  }
})

test('a full verify run records its ticket, branch and commit for --pull', async () => {
  const io = verifyIo({ database: 'seeded' })
  await verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG })
  assert.deepEqual(JSON.parse(io.writes[MARK]), {
    number: 9,
    branch: BRANCH,
    commit: HEAD,
    dir: TICKET_DIR,
  })
})

test('verify --pull warns to run verify again when the lockfile or the migrations changed since the mark', async () => {
  for (const [changed, what] of [
    ['pnpm-lock.yaml\n', /pnpm-lock\.yaml|lockfile/i],
    ['packages/db/migrations/global.d1/0012_add_x.sql\n', /migration/i],
  ]) {
    const io = verifyIo({ database: 'seeded', serving: [true], after: true, changed })
    await verify(io, { args: { numbers: [9], pull: true }, config: CONFIG })
    assert.match(said(io), what)
    assert.match(said(io), /pnpm work verify 9/)
    assert.ok(!joined(io).some((c) => /^pnpm install|d1 migrations/.test(c)))
    // The diff runs from the mark's commit, in the ticket folder.
    const diff = joined(io).find((c) => / diff /.test(` ${c} `))
    assert.ok(diff?.includes(OLDER), joined(io).join('\n'))
    assert.ok(diff.startsWith(`git -C ${TICKET} `), diff)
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
    [join(import.meta.dirname, '..', 'work.mjs'), 'verify', '999999', '--fresh-data', '--dry-run'],
    // A set GH_TOKEN skips app-token.mjs: CI has no App key, and the test must not need one.
    { encoding: 'utf8', timeout: 30_000, env: { ...process.env, GH_TOKEN: 'test-token' } },
  )

  assert.equal(result.status, 1)
  assert.match(result.stderr, /#999999 has no branch yet/)
})

// `pnpm work run`: the same check on the folder it is launched from, with no ticket.
const runArgs = (flags) => ({ args: { command: 'run', numbers: [], ...flags }, config: CONFIG })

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
  for (const env of [...io.envs, ...io.spawnedEnvs])
    assert.deepEqual(env, { GH_TOKEN: '', SENTRY_AUTH_TOKEN: '' })
})

test('verify --pull refuses a check started by run', async () => {
  const running = { branch: BRANCH, commit: HEAD, dir: TICKET }
  const io = verifyIo({ database: 'seeded', serving: [true], after: true, running })
  await assert.rejects(
    verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
    /The running check is pnpm work run, not a ticket/,
  )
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

test('verify --pull refuses a running check of another folder, even with a matching mark in the ticket folder', async () => {
  // A verify 9 was stopped, then run started from the main folder on the same port.
  const running = { branch: 'master', commit: HEAD, dir: slashes(MAIN) }
  const io = verifyIo({ database: 'seeded', serving: [true], after: true, running })
  await assert.rejects(
    verify(io, { args: { numbers: [9], pull: true }, config: CONFIG }),
    /The running check is of .+, not the ticket folder/,
  )
})
