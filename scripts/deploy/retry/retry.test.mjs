import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { run } from '../deploy.run.mjs'
import { networkFailure } from './retry.mjs'

const API_DIR = fileURLToPath(new URL('../../../apps/api/', import.meta.url))
const MIGRATE = ['d1', 'migrations', 'apply', 'global-stg', '--env', 'stg', '--remote']
const READ = ['d1', 'execute', 'global-stg', '--json', '--command', 'SELECT 1']
const CUT = 'TypeError: fetch failed'
const SQL_ERROR = 'near "x": syntax error at offset 0: SQLITE_ERROR [code: 7500]'

// A real process in the place of Wrangler: each run fails with the next text, then it works.
function withWrangler(t, failures) {
  const cwd = mkdtempSync(join(tmpdir(), 'deploy-retry-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const bin = join(cwd, 'node_modules', 'wrangler', 'bin')
  mkdirSync(bin, { recursive: true })
  const counter = join(cwd, 'runs')
  writeFileSync(counter, '')
  writeFileSync(
    join(bin, 'wrangler.js'),
    `const { appendFileSync, readFileSync } = require('node:fs')
const failure = ${JSON.stringify(failures)}[readFileSync(${JSON.stringify(counter)}, 'utf8').length]
appendFileSync(${JSON.stringify(counter)}, '.')
if (failure) { console.error(failure); process.exitCode = 1 } else console.log('[]')`,
  )
  const [lines, waits] = [[], []]
  const io = { log: (line) => lines.push(line), sleep: (ms) => waits.push(ms) }
  return {
    wrangler: (args) => run('wrangler', args, { cwd, io }),
    runs: () => readFileSync(counter, 'utf8').length,
    lines,
    waits,
  }
}

test('E1 a network cut in the migrations is repeated and the deploy goes on', (t) => {
  const { wrangler, runs, lines } = withWrangler(t, [CUT])
  wrangler(MIGRATE)
  assert.equal(runs(), 2)
  assert.equal(lines.length, 1)
  assert.match(lines[0], /d1 migrations apply global-stg.*fetch failed.*Attempt 2 of 3/)
})

test('E1 a command whose output is read is repeated too, and returns the good one', (t) => {
  const { wrangler, runs, lines } = withWrangler(t, [CUT])
  assert.equal(wrangler(READ).trim(), '[]')
  assert.equal(runs(), 2)
  assert.doesNotMatch(lines[0], /SELECT/)
})

test('E2 a real error fails at once', (t) => {
  for (const args of [MIGRATE, READ]) {
    const { wrangler, runs, lines } = withWrangler(t, [SQL_ERROR])
    assert.throws(() => wrangler(args))
    assert.equal(runs(), 1)
    assert.deepEqual(lines, [])
  }
})

test('E3 after three cuts it fails, having waited longer each time', (t) => {
  const { wrangler, runs, lines, waits } = withWrangler(t, [CUT, CUT, 'read ECONNRESET', CUT])
  assert.throws(() => wrangler(MIGRATE))
  assert.equal(runs(), 3)
  assert.match(lines.at(-1), /ECONNRESET.*3 of 3/)
  assert.equal(waits.length, 2)
  assert.ok(waits[1] > waits[0])
})

// In a thread of its own: `run` blocks this one. It answers every request with `status`.
async function withApi(t, status) {
  const server = new Worker(
    `const { parentPort } = require('node:worker_threads')
const body = JSON.stringify({ success: false, errors: [{ code: 1, message: 'no' }], messages: [], result: null })
const server = require('node:http').createServer((_, res) => {
  res.writeHead(${status}, { 'content-type': 'application/json' }).end(body)
})
server.listen(0, '127.0.0.1', () => parentPort.postMessage(server.address().port))`,
    { eval: true },
  )
  t.after(() => server.terminate())
  const [port] = await once(server, 'message')
  return `http://127.0.0.1:${port}/client/v4`
}

// The real Wrangler, so an update of it or of Node that stops telling the status is seen here.
for (const { status, repeated } of [
  { status: 502, repeated: 2 },
  { status: 403, repeated: 0 },
])
  test(`a ${status} of the Cloudflare API is repeated ${repeated} times`, async (t) => {
    const lines = []
    const env = {
      ...process.env,
      CLOUDFLARE_API_BASE_URL: await withApi(t, status),
      CLOUDFLARE_API_TOKEN: 'fake',
      CLOUDFLARE_ACCOUNT_ID: 'fake',
      WRANGLER_SEND_METRICS: 'false',
    }
    const io = { log: (line) => lines.push(line), sleep: () => {} }
    assert.throws(() => run('wrangler', ['d1', 'list'], { cwd: API_DIR, env, io }))
    assert.equal(lines.filter((line) => /HTTP 502.*Attempt/.test(line)).length, repeated)
    assert.equal(lines.length, repeated && repeated + 1)
  })

test('a dry run talks to nobody, so it is never repeated', (t) => {
  const { wrangler, runs } = withWrangler(t, [CUT])
  assert.throws(() => wrangler(['deploy', '--dry-run']))
  assert.equal(runs(), 1)
})

test('only the network and the service are worth another attempt', () => {
  for (const [text, failure] of [
    ['\u001B[31mERROR\u001B[0m \u001B[1mECONNRESET\u001B[0m', 'ECONNRESET'],
    ['The Cloudflare API answered HTTP 502', 'HTTP 502'],
    ["The request to Cloudflare's API timed out.", "request to Cloudflare's API timed out"],
    ['Caused by:\n    1: [28] Timeout was reached (x)', '[28] Timeout was reached'],
    ['sentry reported an error: bad gateway (http status: 503)', 'http status: 503'],
  ])
    assert.equal(networkFailure(text), failure)
  for (const text of [
    'Authentication error [code: 10000]',
    'sentry reported an error: invalid token (http status: 401)',
    'no such column: timeout',
    '0012_timeout_503.sql failed',
    `The Cloudflare API answered HTTP 500\n${SQL_ERROR}`,
    '',
  ])
    assert.equal(networkFailure(text), null, text)
})
