// Over 300 lines: two subcommands of one check; they share its steps, the database and the servers.
// `pnpm work verify <n>`: the person's local check of a ticket (docs/procedures/work.md#verify).
// `pnpm work run`: the same check on the folder it is launched from, as it is (docs/procedures/work.md#run).
import { join, resolve } from 'node:path'
import { LOCAL_DATABASES } from '../db/seed.mjs'
import { workspaceFolder } from '../workspace/workspace.mjs'
import * as work from './github-cli.mjs'

const VERIFY_PORT = 8787
const VERIFY_URL = `http://127.0.0.1:${VERIFY_PORT}`
const VERIFY_PERSIST = '.wrangler/verify'
const VERIFY_LOG = '.wrangler/verify.log'
const VITE_LOG = '.wrangler/verify-web.log'
// shortcut: Vite's default port, fixed with --strictPort, so --live refuses when it is taken; make
// it configurable if two checks or another dev server ever need it at once.
const VITE_PORT = 5173
const VITE_URL = `http://localhost:${VITE_PORT}`
const NEEDS_FULL_RUN = /^(pnpm-lock\.yaml|packages\/db\/migrations\/.*)$/
const SEEDED_MARKER = '.seeded'
const CHECK_MARK = 'workampo-check.json'
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js'
const MIGRATIONS = join('packages', 'db', 'migrations')
const SERVE_TRIES = 60
const WORK_LOG_HEADING = /^\s*#{1,6}\s*Work log\s*$/

export const VERIFY_HELP = `  verify <n> --fresh-data | --keep-data [--live] [--open] [--dry-run]
                          The ticket's pushed commit in the ticket folder, its database, the app
                          on port 8787 and the verification list; prints the app's URL. --fresh-data
                          starts a new seeded database; --keep-data keeps the previous one and applies
                          only new migrations; --live adds Vite's dev server with HMR; --open opens
                          the app's URL in the browser
  verify <n> --pull       Check that a running check serves the code pushed on the branch`

export const RUN_HELP = `  run --fresh-data | --keep-data [--live] [--open] [--dry-run]
                          The same check as verify on the folder it is launched from, as it is, with
                          no ticket: the ticket folder at any commit, or the main folder's master;
                          uncommitted changes included (it warns). Each folder has its database`

// Called by parseArgs, so a missing database choice fails before anything runs.
export function checkVerifyArgs({ command = 'verify', freshData, keepData, pull }) {
  if (pull) {
    if (freshData || keepData)
      throw new Error('--pull keeps the running database: it takes no --fresh-data or --keep-data.')
    return
  }
  if (freshData && keepData)
    throw new Error(`${command} takes --fresh-data or --keep-data, not both.`)
  if (!(freshData || keepData))
    throw new Error(
      `${command} needs --fresh-data (a new seeded database) or --keep-data (the previous one, with only new migrations applied).`,
    )
}

export function openCommand(platform, url) {
  if (platform === 'win32') return ['cmd', ['/c', 'start', '', url]]
  return [platform === 'darwin' ? 'open' : 'xdg-open', [url]]
}

export function stopHint(platform, pid) {
  return platform === 'win32' ? `taskkill /PID ${pid} /T /F` : `kill ${pid}`
}

// The verification package lives in the issue's "Work log" (ADR-0020); until it exists,
// the PR's "Progress" comment is the closest thing.
function verificationList({ issueComments, prComments, authors, work }) {
  const workLog = (issueComments ?? []).findLast((c) =>
    work.isHeadedBy(c, { heading: WORK_LOG_HEADING, authors }),
  )
  if (workLog)
    return `From the "Work log" comment by ${work.commentAuthor(workLog)}:\n\n${workLog.body.trim()}`
  const progress = work.latestProgress(prComments, authors)
  if (progress) return `${work.progressSource(progress, 'the PR')}:\n\n${progress.body.trim()}`
  return 'No "Work log" or "Progress" comment with a verification list yet.'
}

async function waitUntilServing(url, io) {
  for (let i = 0; i < SERVE_TRIES; i++) {
    if (await io.isServing(url)) return true
    await io.sleep(1000)
  }
  return false
}

// verify runs the branch's own install scripts, seed and app: none of them gets a credential.
// Blank, not removed, because run() and spawnDetached() merge env over process.env.
// shortcut: a deny list; an allow list would also cut the system variables pnpm and wrangler need on
// Windows. Case-insensitive because Windows variable names are.
const CREDENTIAL =
  /^(GH|GITHUB|BOARD|CLOUDFLARE|SENTRY|UPTIMEROBOT)_|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|PRIVATE|_AUTH|_KEY$/i
export function withoutCredentials(env) {
  return Object.fromEntries(
    Object.keys(env)
      .filter((key) => CREDENTIAL.test(key))
      .map((key) => [key, '']),
  )
}

export async function verify(io, { args, config }) {
  checkVerifyArgs(args)
  const [number] = args.numbers
  const branch = work.readBranches(io).get(number)?.branch
  if (!branch) throw new Error(`#${number} has no branch yet: pnpm work start ${number}`)
  // The `ticket` folder, where the ticket is worked (ADR-0081): never created, switched or reset here.
  const dir = workspaceFolder('ticket', { config, io })
  if (args.pull) return pull({ number, branch, dir, io, work })

  checkFolder({ number, branch, dir, io })
  const again = `pnpm work verify ${number}`
  await refuseToServe(io, { args, dir, again })
  const commit = checkPushed({ branch, dir, io, work, dryRun: args.dryRun })
  await serve(io, { args, dir, commit, again, mark: { number, branch, commit } })
  printList(io, { number, branch, config })
}

// No ticket: the folder it is launched from, as it is (the ticket folder, or the main folder's
// master), at any commit, on a branch or none, with uncommitted changes. Each folder has its database.
export async function run(io, { args }) {
  checkVerifyArgs({ ...args, command: 'run' })
  const dir = resolve(io.run('git', ['rev-parse', '--show-toplevel']).trim())
  const again = 'pnpm work run'
  await refuseToServe(io, { args, dir, again })
  const commit = io.run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim()
  const branch = io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  const dirty = io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  const serves = `${dir} at ${commit.slice(0, 7)} on ${branch || 'no branch'}`
  if (dirty) io.warn(`${serves} has uncommitted changes: they are served too.`)
  await serve(io, { args, dir, again, mark: { branch, commit } })
  io.log(`Serving ${serves}${dirty ? ', with uncommitted changes' : ''}.`)
}

// Before touching anything, also before verify's fetch.
async function refuseToServe(io, { args, dir, again }) {
  // The database choice is always the person's: --keep-data never falls back to a fresh one.
  if (args.keepData && !io.exists(join(dir, 'apps', 'api', VERIFY_PERSIST, SEEDED_MARKER)))
    throw new Error(`No complete database from a previous run to keep: run ${again} --fresh-data.`)
  // Any listener, not only one answering 2xx: the install and --fresh-data would run before the
  // port clash shows up.
  if (!args.dryRun && (await io.isListening(VERIFY_PORT)))
    throw new Error(`Something already listens on ${VERIFY_URL}: stop it before verifying again.`)
  if (!args.dryRun && args.live && (await io.isListening(VITE_PORT)))
    throw new Error(
      `Something already listens on ${VITE_URL}: --live needs Vite on port ${VITE_PORT}, stop it first.`,
    )
}

// From the install to the app's URL. With `commit`, the servers start only if the folder
// is still at it with nothing uncommitted. `again` is the command the refusals suggest.
async function serve(io, { args, dir, commit, again, mark }) {
  const act = work.actor(args, io)
  const health = `${VERIFY_URL}/health`
  const apiDir = join(dir, 'apps', 'api')
  const persist = join(apiDir, VERIFY_PERSIST)
  const seeded = join(persist, SEEDED_MARKER)

  const wrangler = join(apiDir, WRANGLER)
  const branchEnv = withoutCredentials(io.env)
  const visible = (cwd) => ({ cwd, isVisible: true, env: branchEnv })
  // Another branch can need a new node_modules, and pnpm 10 asks before purging it: with no TTY it aborts.
  act('pnpm', ['install', '--config.confirm-modules-purge=false'], visible(dir))

  const keepsData = Boolean(args.keepData)
  if (keepsData && !args.dryRun)
    refuseUnknownMigrations({
      again,
      dir,
      io,
      appliedIn: (db) =>
        io.run(
          'node',
          [
            wrangler,
            'd1',
            'execute',
            db,
            '--local',
            '--persist-to',
            persist,
            '--json',
            '--command',
            'SELECT name FROM d1_migrations',
          ],
          { cwd: apiDir, env: branchEnv },
        ),
    })

  // The Worker serves the built SPA (ADR-0073), as in production.
  act('pnpm', ['--filter', '@workampo/web', 'build'], visible(dir))

  if (keepsData) io.log(`Keeping ${persist}: only new migrations are applied, no seed.`)
  else if (args.dryRun) io.log(`Would remove ${persist}`)
  else io.remove(persist)

  for (const db of Object.values(LOCAL_DATABASES))
    applyMigrations({
      act,
      keepsData,
      again,
      args: [wrangler, 'd1', 'migrations', 'apply', db, '--local', '--persist-to', persist],
      options: visible(apiDir),
    })

  if (!keepsData) {
    act('node', [join('scripts', 'db', 'seed.mjs'), '--persist-to', persist], visible(dir))
    if (!args.dryRun) io.writeFile(seeded, `${new Date().toISOString()}\n`)
  }
  // The install, the build and the seed take a while: an edit meanwhile would run unpushed code.
  if (commit) checkUnchanged({ dir, commit, io })
  if (!args.dryRun) io.writeFile(checkMark(io), JSON.stringify({ ...mark, dir }))

  const dev = [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', String(VERIFY_PORT)]
  dev.push('--persist-to', persist)
  // Started through `pnpm work`, npm_execpath is pnpm's own script: Node cannot spawn pnpm.cmd without a shell.
  const [pnpm, ...pnpmArgs] = io.env.npm_execpath ? ['node', io.env.npm_execpath] : ['pnpm']
  const vite = [...pnpmArgs, '--filter', '@workampo/web', 'dev', '--strictPort']
  // The app's own page, never /health: that one only tells the script the app is up.
  const page = args.live ? VITE_URL : `${VERIFY_URL}/`
  const [openFile, openArgs] = openCommand(io.platform, page)
  if (args.dryRun) {
    io.log(`Would start in the background: ${['node', ...dev].map(work.shown).join(' ')}`)
    if (args.live)
      io.log(`Would start in the background: ${[pnpm, ...vite].map(work.shown).join(' ')}`)
    if (args.open) io.log(`Would run: ${[openFile, ...openArgs].map(work.shown).join(' ')}`)
  } else {
    const log = join(apiDir, VERIFY_LOG)
    const pid = io.spawnDetached('node', { args: dev, cwd: apiDir, log, env: branchEnv })
    if (!(await waitUntilServing(health, io))) {
      const hint = stopHint(io.platform, pid)
      const [stop, ...stopArgs] = hint.split(' ')
      const isStopped = work.tryRun(io, { command: stop, args: stopArgs }) !== null
      const notServing = `wrangler dev did not answer after ${SERVE_TRIES} tries 1 s apart`
      throw new Error(
        isStopped
          ? `${notServing} and was stopped: see ${log}`
          : `${notServing} and could not be stopped: stop process ${pid} with ${hint}; see ${log}`,
      )
    }
    io.log(`App running at ${VERIFY_URL} (log: ${log}).`)
    io.log(`Stop it with: ${stopHint(io.platform, pid)}`)
    if (args.live) {
      const viteLog = join(apiDir, VITE_LOG)
      const vitePid = io.spawnDetached(pnpm, { args: vite, cwd: dir, log: viteLog, env: branchEnv })
      io.log(`SPA with HMR at ${VITE_URL} (log: ${viteLog}).`)
      io.log(`Stop Vite with: ${stopHint(io.platform, vitePid)}`)
      if (!(await waitUntilServing(VITE_URL, io)))
        io.warn(`Vite did not answer yet: see ${viteLog}`)
    }
    io.log(`Open the app at ${page}`)
    if (args.open && work.tryRun(io, { command: openFile, args: openArgs }) === null)
      io.warn(`Open ${page} in the browser.`)
  }
}

function printList(io, { number, branch, config }) {
  const repo = config.github.repository
  const [open] = work.ghJson(io, [
    'pr',
    'list',
    '--repo',
    repo,
    '--head',
    branch,
    '--state',
    'open',
    '--json',
    'number',
  ])
  const list = verificationList({
    issueComments: work.readComments(io, { repository: repo, number }),
    prComments: open ? work.readComments(io, { repository: repo, number: open.number }) : [],
    authors: work.trustedAuthors(config),
    work,
  })
  io.log(`\n${list}`)
}

// The folder as start left it: on the ticket's branch with nothing uncommitted. Read-only.
function checkFolder({ number, branch, dir, io }) {
  if (!io.exists(dir))
    throw new Error(
      `No ticket folder at ${dir}: pnpm work start ${number} creates it on the branch.`,
    )
  const current = io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  if (current !== branch)
    throw new Error(
      `The ticket folder ${dir} is on ${current || 'a detached HEAD'}, not ${branch}: pnpm work start ${number} puts it there.`,
    )
  if (io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim())
    throw new Error(
      `The ticket folder ${dir} has uncommitted changes: commit and push them, so the check runs the pushed code.`,
    )
}

// Still the checked commit with nothing uncommitted, before the servers start on it.
function checkUnchanged({ dir, commit, io }) {
  const head = io.run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim()
  const dirty = io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  if (head !== commit || dirty)
    throw new Error(
      `The ticket folder ${dir} changed while verify ran (${head === commit ? 'uncommitted changes: an edit, or the install rewrote a tracked file' : `now at ${head.slice(0, 7)}`}): commit and push, then run it again.`,
    )
}

// The person checks exactly what was pushed: HEAD must be origin/<branch>. Returns that commit.
// A failed fetch stops it: a cached origin/<branch> may name a branch that is no longer pushed. A
// dry run fetches nothing and compares with the last fetched one.
function checkPushed({ branch, dir, io, work, dryRun }) {
  const fetch = ['fetch', 'origin', branch]
  if (dryRun) io.log(`Would run: git ${fetch.join(' ')} (comparing with the last fetched one)`)
  else if (work.tryRun(io, { command: 'git', args: fetch }) === null)
    throw new Error(
      `Could not fetch origin/${branch}: check the network and that the branch is pushed, then run it again.`,
    )
  const pushed = work
    .tryRun(io, {
      command: 'git',
      args: ['-C', dir, 'rev-parse', '--verify', '--quiet', `origin/${branch}`],
    })
    ?.trim()
  if (!pushed)
    throw new Error(`${branch} is not pushed: push it first, so the check runs the pushed code.`)
  const head = io.run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim()
  if (head !== pushed)
    throw new Error(
      `The ticket folder is at ${head.slice(0, 7)} but origin/${branch} is at ${pushed.slice(0, 7)}: push (or pull) first, so the check runs the pushed code.`,
    )
  return head
}

// Nothing to check out: the servers run the ticket folder itself and reload it; the database is not touched.
async function pull({ number, branch, dir, io, work }) {
  if (!(await io.isServing(`${VERIFY_URL}/health`)))
    throw new Error(
      `Nothing answers on ${VERIFY_URL}: start the check with pnpm work verify ${number} --fresh-data or --keep-data.`,
    )
  const running = runningCheck(io)
  const isHere = Boolean(running?.dir) && resolve(running.dir) === resolve(dir)
  if (!isHere || running.number !== number || running.branch !== branch) {
    let what = 'of an unknown ticket'
    if (running?.dir && !isHere) what = `of ${running.dir}, not the ticket folder`
    else if (running?.number) what = `#${running.number} on ${running.branch}`
    else if (running) what = 'pnpm work run, not a ticket'
    throw new Error(
      `The running check is ${what}: --pull only updates the same ticket's branch. Run pnpm work verify ${number} --fresh-data or --keep-data.`,
    )
  }
  checkFolder({ number, branch, dir, io })
  const head = checkPushed({ branch, dir, io, work })
  // Since the full run's commit: those changes need an install or a migration.
  const changed = running.commit
    ? io
        .run('git', ['-C', dir, 'diff', '--name-only', running.commit, 'HEAD'])
        .split('\n')
        .map((path) => path.trim())
        .filter((path) => NEEDS_FULL_RUN.test(path))
    : []
  if (changed.length)
    io.warn(
      `${changed.join(', ')} changed since the full run, and --pull does not install or migrate: run pnpm work verify ${number} again with --keep-data or --fresh-data.`,
    )
  io.log(
    `${dir} is on ${branch} at ${head.slice(0, 7)}, the pushed commit: wrangler reloads the API, and Vite the SPA with --live.`,
  )
  io.log('Without --live the SPA is the built one: only the API code was refreshed.')
}

// One mark for the one check on port 8787, written by the last full verify or run and naming its
// folder, so --pull never takes another folder's server or another ticket's database for its own. It
// lives in the git folder the main and ticket folders share: a mark in each folder could go stale.
function checkMark(io) {
  const common = io.run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim()
  return join(common, CHECK_MARK)
}

function runningCheck(io) {
  try {
    return JSON.parse(io.readFile(checkMark(io)))
  } catch {
    return null
  }
}

// A kept database ahead of the branch (another ticket's migrations) would run this branch's code on a
// schema it does not know; starting fresh is the person's call, never taken here.
function refuseUnknownMigrations({ again, dir, io, appliedIn }) {
  const unknown = Object.entries(LOCAL_DATABASES).flatMap(([kind, db]) => {
    const branchMigrations = new Set(io.list(join(dir, MIGRATIONS, `${kind}.d1`)))
    const [{ results }] = JSON.parse(appliedIn(db))
    return results.map((row) => row.name).filter((name) => !branchMigrations.has(name))
  })
  if (unknown.length)
    throw new Error(
      `The kept database has migrations this branch does not have: ${unknown.join(', ')}. Run ${again} --fresh-data to start from a fresh database.`,
    )
}

function applyMigrations({ act, keepsData, again, args, options }) {
  try {
    act('node', args, options)
  } catch (error) {
    if (!keepsData) throw error
    throw new Error(
      `A new migration does not apply to the kept data (${error.message}). Run ${again} --fresh-data to start from a fresh database.`,
    )
  }
}
