// A static server for a local folder: `pnpm prototype` serves the `prototype` folder (ADR-0093),
// also from `.claude/launch.json`. Local files only, so it binds 127.0.0.1, answers GET and HEAD,
// answers only its own Host (no DNS rebinding), and serves nothing outside its root: no `..`, no
// encoded escape, no symlink out, no listing.
// node scripts/workspace/serve/serve.mjs --folder <logical name> | --dir <repo path> [--port <n>]
import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { workspaceFolder } from '../workspace.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const HOST = '127.0.0.1'
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const isInside = (root, path) => {
  const rel = relative(root, path)
  return rel === '' || !(rel === '..' || rel.startsWith(`..${sep}`) || resolve(rel) === rel)
}

function realFile(root, path) {
  let real
  try {
    real = realpathSync.native(path)
  } catch {
    return null
  }
  if (!isInside(root, real)) return null
  let stats
  try {
    stats = statSync(real)
  } catch {
    return null
  }
  if (stats.isDirectory()) return realFile(root, join(real, 'index.html'))
  return stats.isFile() ? real : null
}

/** The file a request path serves inside `root`, or null (escape, malformed, missing, no index.html). */
export function resolveRequest(root, urlPath) {
  if (typeof urlPath !== 'string' || !urlPath.startsWith('/')) return null
  let path
  try {
    path = decodeURIComponent(urlPath.split('?')[0])
  } catch {
    return null
  }
  // Backslashes and drive letters mean something to Windows paths; a URL path never needs them.
  if (path.startsWith('//') || /[\\\0]/.test(path)) return null
  const segments = path.split('/').filter(Boolean)
  if (segments.some((s) => s === '..' || s === '.' || s.includes(':'))) return null
  let realRoot
  try {
    realRoot = realpathSync.native(root)
  } catch {
    // The root is gone for now (a rebuild): 404 until it is back.
    return null
  }
  const target = resolve(realRoot, ...segments)
  if (!isInside(realRoot, target)) return null
  // The real path, symlinks followed, must still be inside.
  return realFile(realRoot, target)
}

function rootFrom(argv) {
  const value = (flag) => {
    const i = argv.indexOf(flag)
    return i >= 0 ? argv[i + 1] : undefined
  }
  const folder = value('--folder')
  const dir = value('--dir')
  const port = Number(value('--port') ?? 8770)
  if (Boolean(folder) === Boolean(dir) || !Number.isInteger(port))
    throw new Error('Usage: serve.mjs --folder <logical name> | --dir <repo path> [--port <n>]')
  if (dir) return { root: resolve(ROOT, dir), port }
  const config = parse(readFileSync(join(ROOT, 'project.yaml'), 'utf8'))
  const io = {
    run: (command, args) => execFileSync(command, args, { cwd: ROOT, encoding: 'utf8' }),
    exists: existsSync,
    readFile: (file) => readFileSync(file, 'utf8'),
  }
  return { root: workspaceFolder(folder, { config, io }), port }
}

const text = (response, { status, body }) =>
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end(body)

function answer({ root, port }, { request, response }) {
  response.setHeader('X-Content-Type-Options', 'nosniff')
  // Only this machine's names: a DNS-rebinding page sends its own Host.
  const hosts = [`${HOST}:${port}`, `localhost:${port}`]
  if (!hosts.includes((request.headers.host ?? '').toLowerCase()))
    return text(response, { status: 421, body: 'Wrong host' })
  if (!['GET', 'HEAD'].includes(request.method ?? '')) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  let pathname
  try {
    pathname = new URL(request.url ?? '/', 'http://x').pathname
  } catch {
    // `//%` is a URL with a broken authority.
    return text(response, { status: 400, body: 'Bad request' })
  }
  const file = resolveRequest(root, pathname)
  if (!file) return text(response, { status: 404, body: 'Not found' })
  response.writeHead(200, {
    'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  })
  if (request.method === 'HEAD') response.end()
  else
    createReadStream(file)
      .on('error', () => response.destroy())
      .pipe(response)
}

/** Serves `root` on 127.0.0.1:`port` (0: any free port); resolves with the listening server. */
export function serve(root, port) {
  const server = createServer((request, response) => {
    try {
      answer({ root, port: server.address().port }, { request, response })
    } catch {
      // One request's failure never stops the server.
      if (!response.headersSent) text(response, { status: 500, body: 'Error' })
      else response.destroy()
    }
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, HOST, () => done(server))
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { root, port } = rootFrom(process.argv.slice(2))
    if (!existsSync(root)) throw new Error(`Nothing to serve: ${root} does not exist.`)
    await serve(root, port)
    console.log(`Serving ${root} at http://${HOST}:${port}/`)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
