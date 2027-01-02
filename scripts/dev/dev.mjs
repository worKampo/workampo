// `pnpm dev`: the landing, the help, the app with its API and the backoffice, on this folder's own ports and data.
//   --fresh  deletes this folder's local data and starts from the seed
//   --live   the app refreshes when its code changes
//   --agent  the agent's own server, in the background; `pnpm go` stops it (or `--agent --stop`)
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { connect } from 'node:net'
import { join } from 'node:path'
import { deleteOldData, realIo } from '../db/local-data/local-data.mjs'
import { LOCAL_DATABASES } from '../db/seed/seed.mjs'
import { mainFolder } from '../workspace/workspace.mjs'

// Another name for each: a browser shares the cookies between the ports of one name, and signing
// in on one would close the other's session. 8788 and 8789 are the e2e suites'.
export const SERVERS = {
  main: {
    ...{ host: 'localhost', port: 8787, vite: 5173, inspector: 9229, data: 'dev' },
    ...{ bo: 8797, boInspector: 9239 },
  },
  ticket: {
    ...{ host: 'wip.localhost', port: 8786, vite: 5172, inspector: 9228, data: 'dev' },
    ...{ bo: 8796, boInspector: 9238 },
  },
  agent: {
    ...{ host: 'agent.localhost', port: 8790, vite: 5176, inspector: 9232, data: 'agent' },
    ...{ bo: 8800, boInspector: 9242 },
  },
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
  const ports = [8788, 8789, 8798, ...Object.values(SERVERS).flatMap((s) => [s.port, s.bo])]
  if ((await Promise.all(ports.map(isListening))).some(Boolean)) return
  for (const app of ['api', 'bo'])
    rmSync(join(dir, 'apps', app, '.wrangler', 'tmp'), { recursive: true, force: true })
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
  const { port, bo } = SERVERS.agent
  if (new RegExp(`:(?:${port}|${bo})\\s.*LISTENING`).test(stdout))
    for (const pid of pids) spawnSync('taskkill', ['/PID', pid, '/T', '/F'])
}

function prepareData({ dir, persist, isFresh, env }) {
  const seeded = join(persist, '.seeded')
  const wrangler = (args, { capture = false } = {}) =>
    execFileSync('node', [WRANGLER, ...args], {
      ...{ cwd: join(dir, 'apps', 'api'), env, encoding: 'utf8' },
      stdio: ['ignore', capture ? 'pipe' : 'inherit', 'inherit'],
    })
  if (isFresh) rmSync(persist, { recursive: true, force: true })
  const isHalfway = !existsSync(seeded)
  deleteOldData({ persist, isHalfway, byHand: 'pnpm dev --fresh' }, { ...realIo, wrangler })
  const isKept = existsSync(persist)
  for (const db of Object.values(LOCAL_DATABASES)) {
    try {
      wrangler(['d1', 'migrations', 'apply', db, '--local', '--persist-to', persist])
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
  for (const port of [server.port, server.bo, ...(flags.live ? [server.vite] : [])])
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
  const built = '--filter=@workampo/web --filter=@workampo/bo'
  pnpm(`turbo run build ${built} --cache-dir=.turbo/cache --output-logs=errors-only`)
  prepareData({ dir, persist, isFresh: flags.fresh, env })

  mkdirSync(join(dir, '.wrangler'), { recursive: true })
  const log = flags.agent ? openSync(join(dir, '.wrangler', 'agent-server.log'), 'w') : 'inherit'
  const options = { env, stdio: ['ignore', log, log], detached: flags.agent, windowsHide: true }
  if (flags.agent) writeFileSync(join(dir, AGENT_PID), '')
  const start = async ({ app, port, args, extraEnv }) => {
    const child = spawn('node', args, {
      ...{ ...options, cwd: join(dir, 'apps', app) },
      env: { ...env, ...extraEnv },
    })
    if (flags.agent) appendFileSync(join(dir, AGENT_PID), `${child.pid} `)
    await waitFor(port)
  }
  const worker = ({ app, port, inspector, address }) => {
    const args = [WRANGLER, 'dev', '--local', '--ip', '127.0.0.1', '--port', port]
    args.push('--persist-to', persist, '--inspector-port', inspector, '--var', address)
    return start({ app, port, args })
  }
  // The links each one makes carry the app's address here.
  const { port, inspector, bo, boInspector } = server
  await worker({ app: 'api', port, inspector, address: `PUBLIC_BASE_URL:${page}` })
  await worker({ app: 'bo', port: bo, inspector: boInspector, address: `APP_BASE_URL:${page}` })
  if (flags.live) {
    const vite = ['--host', '127.0.0.1', '--strictPort', '--port', server.vite]
    const args = [join('node_modules', 'vite', 'bin', 'vite.js'), ...vite]
    const extraEnv = { WORKAMPO_API_PORT: String(server.port) }
    await start({ app: 'web', port: server.vite, args, extraEnv })
  }
  console.log(`\n${page}\nBackoffice: http://${server.host}:${server.bo}\n`)
  if (flags.agent) process.exit(0)
}

if (import.meta.main)
  await main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
