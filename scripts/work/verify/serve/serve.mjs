// The check's servers: from the install to the app's URL, with no credential for the branch's code.
import { join } from 'node:path'
import { LOCAL_DATABASES } from '../../../db/seed/seed.mjs'
import * as work from '../../github-cli/github-cli.mjs'
import { checkMark, checkUnchanged } from '../verify.folder-checks.mjs'
import { applyMigrations, refuseUnknownMigrations } from '../verify.migrations.mjs'

const VERIFY_PERSIST = '.wrangler/verify'
const VERIFY_LOG = '.wrangler/verify.log'
const VITE_LOG = '.wrangler/verify-web.log'
const SEEDED_MARKER = '.seeded'
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js'
const SERVE_TRIES = 60

export function openCommand(platform, url) {
  if (platform === 'win32') return ['cmd', ['/c', 'start', '', url]]
  return [platform === 'darwin' ? 'open' : 'xdg-open', [url]]
}

export function stopHint(platform, pid) {
  return platform === 'win32' ? `taskkill /PID ${pid} /T /F` : `kill ${pid}`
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

// Before touching anything, also before verify's fetch.
export async function refuseToServe(io, { args, dir, again, ports }) {
  // The database choice is always the person's: --keep-data never falls back to a fresh one.
  if (args.keepData && !io.exists(join(dir, 'apps', 'api', VERIFY_PERSIST, SEEDED_MARKER)))
    throw new Error(`No complete database from a previous run to keep: run ${again} --fresh-data.`)
  // Any listener, not only one answering 2xx: the install and --fresh-data would run before the
  // port clash shows up.
  if (!args.dryRun && (await io.isListening(ports.app)))
    throw new Error(`Something already listens on ${ports.appUrl}: stop it before verifying again.`)
  if (!args.dryRun && args.live && (await io.isListening(ports.vite)))
    throw new Error(
      `Something already listens on ${ports.viteUrl}: --live needs Vite on port ${ports.vite}, stop it first.`,
    )
}

// From the install to the app's URL. With `commit`, the servers start only if the folder
// is still at it with nothing uncommitted. `again` is the command the refusals suggest.
export async function serve(io, { args, dir, commit, again, mark, ports }) {
  const act = work.actor(args, io)
  const health = `${ports.appUrl}/health`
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

  // The Worker serves the built SPA and the landing beside it (ADR-0073), as in production.
  act('pnpm', ['--filter', '@workampo/marketing', 'build'], visible(dir))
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
    act('node', ['scripts/db/seed/seed.mjs', '--persist-to', persist], visible(dir))
    if (!args.dryRun) io.writeFile(seeded, `${new Date().toISOString()}\n`)
  }
  // The install, the build and the seed take a while: an edit meanwhile would run unpushed code.
  if (commit) checkUnchanged({ dir, commit, io })
  if (!args.dryRun) io.writeFile(checkMark(io, ports.app), JSON.stringify({ ...mark, dir }))

  const dev = [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', String(ports.app)]
  dev.push('--persist-to', persist, '--inspector-port', String(ports.inspector))
  // The links the API builds (a new company's address) point to this check's own port, as
  // wrangler.jsonc's localhost:8787 does for slot 0, never to the other folder's check.
  dev.push('--var', `PUBLIC_BASE_URL:http://localhost:${ports.app}`)
  // Started through `pnpm work`, npm_execpath is pnpm's own script: Node cannot spawn pnpm.cmd without a shell.
  const [pnpm, ...pnpmArgs] = io.env.npm_execpath ? ['node', io.env.npm_execpath] : ['pnpm']
  const vite = [
    ...pnpmArgs,
    '--filter',
    '@workampo/web',
    'dev',
    '--strictPort',
    '--port',
    String(ports.vite),
  ]
  // The app's own page, never /health: that one only tells the script the app is up.
  const page = args.live ? ports.viteUrl : `${ports.appUrl}/`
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
    io.log(`App running at ${ports.appUrl} (log: ${log}).`)
    io.log(`Stop it with: ${stopHint(io.platform, pid)}`)
    if (args.live) {
      // Vite's /api proxy reads the app port, set on every slot: an inherited one never wins.
      const viteEnv = { ...branchEnv, WORKAMPO_API_PORT: String(ports.app) }
      const viteLog = join(apiDir, VITE_LOG)
      const vitePid = io.spawnDetached(pnpm, { args: vite, cwd: dir, log: viteLog, env: viteEnv })
      io.log(`SPA with HMR at ${ports.viteUrl} (log: ${viteLog}).`)
      io.log(`Stop Vite with: ${stopHint(io.platform, vitePid)}`)
      if (!(await waitUntilServing(ports.viteUrl, io)))
        io.warn(`Vite did not answer yet: see ${viteLog}`)
    }
    io.log(`Open the app at ${page}`)
    if (args.open && work.tryRun(io, { command: openFile, args: openArgs }) === null)
      io.warn(`Open ${page} in the browser.`)
    return pid
  }
}
