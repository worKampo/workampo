// `pnpm dev`: the landing, the help and the app with its API, on this folder's own port and data.
//   --fresh  deletes this folder's local data and starts from the seed
//   --live   the app refreshes when its code changes
//   --agent  the agent's own server, in the background; `pnpm go` stops it (or `--agent --stop`)
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { connect } from 'node:net'
import { join } from 'node:path'
import { LOCAL_DATABASES } from '../db/seed/seed.mjs'
import { mainFolder } from '../workspace/workspace.mjs'

// Another name for each: a browser shares the cookies between the ports of one name, and signing
// in on one would close the other's session. 8788 and 8789 are the e2e suites'.
export const SERVERS = {
  main: { host: 'localhost', port: 8787, vite: 5173, inspector: 9229, data: 'dev' },
  ticket: { host: 'wip.localhost', port: 8786, vite: 5172, inspector: 9228, data: 'dev' },
  agent: { host: 'agent.localhost', port: 8790, vite: 5176, inspector: 9232, data: 'agent' },
}
const FLAGS = ['--fresh', '--live', '--agent', '--stop']
const AGENT_PID = join('.wrangler', 'agent-server.pid')
const WRANGLER = join('node_modules', 'wrangler', 'bin', 'wrangler.js')
const CREDENTIAL =
  /^(GH|GITHUB|CLOUDFLARE|SENTRY|UPTIMEROBOT|ANTHROPIC)_|TOKEN|SECRET|PASSWORD|_KEY$/i

export function parseFlags(argv) {
  const unknown = argv.filter((flag) => !FLAGS.includes(flag))
  if (unknown.length)
    throw new Error(`No conozco ${unknown.join(' ')}. Uso: pnpm dev [--fresh] [--live]`)
  return Object.fromEntries(FLAGS.map((flag) => [flag.slice(2), argv.includes(flag)]))
}

export const serverOf = ({ dir, main, isAgent }) =>
  SERVERS[(isAgent && 'agent') || (dir === main ? 'main' : 'ticket')]

/** The migrations in the kept data that this code does not have. */
export const unknownMigrations = ({ applied, known }) => applied.filter((n) => !known.includes(n))

const isListening = (port) =>
  new Promise((done) => {
    const socket = connect({ port, host: '127.0.0.1' })
    socket.once('connect', () => done(true) ?? socket.destroy())
    socket.once('error', () => done(false))
  })

async function waitFor(port) {
  for (let i = 0; i < 90; i++) {
    if (await isListening(port)) return
    await new Promise((done) => setTimeout(done, 1000))
  }
  throw new Error(`El servidor no contesta en el puerto ${port}.`)
}

/** What each server leaves when it is closed: 200 MB in some weeks. Another one may be using it. */
async function emptyTmp(dir) {
  const ports = [8786, 8787, 8788, 8789, 8790]
  if ((await Promise.all(ports.map(isListening))).some(Boolean)) return
  rmSync(join(dir, 'apps', 'api', '.wrangler', 'tmp'), { recursive: true, force: true })
}

/** Stops the agent's server and no other, wherever it was left. */
export function stopAgentServer(dir) {
  const file = join(dir, AGENT_PID)
  if (!existsSync(file)) return
  const pids = readFileSync(file, 'utf8').trim().split(' ')
  rmSync(file)
  if (process.platform !== 'win32')
    return spawnSync('kill', ['--', ...pids.map((pid) => `-${pid}`)])
  // Windows gives an old number to a new program: it is ours only while its port is taken.
  const { stdout } = spawnSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' })
  if (new RegExp(`:${SERVERS.agent.port}\\s.*LISTENING`).test(stdout))
    for (const pid of pids) spawnSync('taskkill', ['/PID', pid, '/T', '/F'])
}

function prepareData({ dir, persist, isFresh, env }) {
  const api = join(dir, 'apps', 'api')
  const seeded = join(persist, '.seeded')
  const d1 = (args, options = { stdio: 'inherit' }) =>
    execFileSync('node', [WRANGLER, 'd1', ...args, '--local', '--persist-to', persist], {
      ...{ cwd: api, env, encoding: 'utf8' },
      ...options,
    })
  if (isFresh) rmSync(persist, { recursive: true, force: true })
  const isKept = existsSync(persist)
  if (isKept && !existsSync(seeded))
    throw new Error('Los datos locales quedaron a medias. Para empezar de cero: pnpm dev --fresh')
  for (const [kind, db] of Object.entries(LOCAL_DATABASES)) {
    if (isKept) {
      const query = ['execute', db, '--json', '--command', 'SELECT name FROM d1_migrations']
      const [{ results }] = JSON.parse(d1(query, { stdio: ['ignore', 'pipe', 'inherit'] }))
      const known = readdirSync(join(dir, 'packages', 'db', 'migrations', `${kind}.d1`))
      const unknown = unknownMigrations({ applied: results.map((r) => r.name), known })
      if (unknown.length)
        throw new Error(
          `Los datos locales son de otro código (${unknown.join(', ')}). Para empezar de cero: pnpm dev --fresh`,
        )
    }
    try {
      d1(['migrations', 'apply', db])
    } catch {
      throw new Error(
        'Una migración no encaja con los datos. Para empezar de cero: pnpm dev --fresh',
      )
    }
  }
  if (isKept) return
  const seed = ['scripts/db/seed/seed.mjs', '--persist-to', persist]
  execFileSync('node', seed, { cwd: dir, env, stdio: 'inherit' })
  writeFileSync(seeded, '')
}

async function main() {
  const flags = parseFlags(process.argv.slice(2))
  const git = (command, args) => execFileSync(command, args, { encoding: 'utf8' }).trim()
  const dir = join(git('git', ['rev-parse', '--show-toplevel']))
  if (flags.stop) return stopAgentServer(dir)
  if (flags.agent) stopAgentServer(dir)
  const folder = join(mainFolder({ run: git }))
  const server = serverOf({ dir, main: folder, isAgent: flags.agent })
  for (const port of [server.port, ...(flags.live ? [server.vite] : [])])
    if (await isListening(port))
      throw new Error(`El puerto ${port} está ocupado: cierra lo que lo usa y repite la orden.`)

  await emptyTmp(dir)

  // The code of a branch runs without the credentials of this console.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !CREDENTIAL.test(k)))
  const page = `http://${server.host}:${flags.live ? server.vite : server.port}`
  const persist = join(dir, 'apps', 'api', '.wrangler', server.data)
  const pnpm = (args, extra) =>
    execFileSync(`pnpm ${args}`, {
      cwd: dir,
      env: { ...env, ...extra },
      stdio: 'inherit',
      shell: true,
    })
  pnpm('install --frozen-lockfile --prefer-offline --config.confirm-modules-purge=false')
  // Cached: with the same code there is nothing to build.
  pnpm('turbo run build --filter=@workampo/web --cache-dir=.turbo/cache --output-logs=errors-only')
  prepareData({ dir, persist, isFresh: flags.fresh, env })

  mkdirSync(join(dir, '.wrangler'), { recursive: true })
  const log = flags.agent ? openSync(join(dir, '.wrangler', 'agent-server.log'), 'w') : 'inherit'
  const options = { env, stdio: ['ignore', log, log], detached: flags.agent, windowsHide: true }
  const args = ['dev', '--local', '--ip', '127.0.0.1', '--port', server.port]
  args.push('--persist-to', persist, '--inspector-port', server.inspector)
  // The links the API makes carry this server's address.
  args.push('--var', `PUBLIC_BASE_URL:${page}`)
  const api = spawn('node', [WRANGLER, ...args], { ...options, cwd: join(dir, 'apps', 'api') })
  if (flags.agent) writeFileSync(join(dir, AGENT_PID), `${api.pid} `)
  await waitFor(server.port)
  if (flags.live) {
    const vite = ['--host', '127.0.0.1', '--strictPort', '--port', server.vite]
    const web = spawn('node', [join('node_modules', 'vite', 'bin', 'vite.js'), ...vite], {
      ...{ ...options, cwd: join(dir, 'apps', 'web') },
      env: { ...env, WORKAMPO_API_PORT: String(server.port) },
    })
    if (flags.agent) appendFileSync(join(dir, AGENT_PID), String(web.pid))
    await waitFor(server.vite)
  }
  console.log(`\n${page}\n`)
  if (flags.agent) process.exit(0)
}

if (import.meta.main)
  await main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
