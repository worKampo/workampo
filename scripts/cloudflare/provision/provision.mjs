// Creates the D1 databases, KV namespaces and queues of stg and prod, only the missing ones, and prints
// the IDs of the databases and namespaces (wrangler.jsonc names a queue, it needs no ID):
//   CLOUDFLARE_API_TOKEN=<one-day token> CLOUDFLARE_ACCOUNT_ID=<id> node scripts/cloudflare/provision/provision.mjs
// IDs are not secrets (ADR-0045); the token is only passed to Wrangler through the environment.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

export const RESOURCES = [
  { env: 'stg', binding: 'DB_GLOBAL', kind: 'd1', name: 'global-stg' },
  { env: 'stg', binding: 'DB_SHARD_1', kind: 'd1', name: 'shard-1-stg' },
  { env: 'stg', binding: 'LANDINGS', kind: 'kv', name: 'landings-stg' },
  { env: 'prod', binding: 'DB_GLOBAL', kind: 'd1', name: 'global-prod' },
  { env: 'prod', binding: 'DB_SHARD_1', kind: 'd1', name: 'shard-1-prod' },
  { env: 'prod', binding: 'LANDINGS', kind: 'kv', name: 'landings-prod' },
  // One queue per task type and its dead-letter queue (ADR-0096), in the EU: a copy carries a person's
  // data. The producer binding COPIES and the consumers name them in wrangler.jsonc.
  { env: 'stg', kind: 'queue', name: 'copies-stg' },
  { env: 'stg', kind: 'queue', name: 'copies-dlq-stg' },
  { env: 'prod', kind: 'queue', name: 'copies-prod' },
  { env: 'prod', kind: 'queue', name: 'copies-dlq-prod' },
]

const REQUIRED_VARS = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']
// Wrangler is a dependency of apps/api, not of the root workspace.
const WRANGLER = join(
  fileURLToPath(new URL('../../../apps/api', import.meta.url)),
  'node_modules',
  'wrangler',
  'bin',
  'wrangler.js',
)

export function missingVars(env) {
  return REQUIRED_VARS.filter((name) => !env[name])
}

const CREATE = {
  d1: (name) => ['d1', 'create', name],
  kv: (name) => ['kv', 'namespace', 'create', name],
  queue: (name) => ['queues', 'create', name],
}

export function createArgs({ kind, name }) {
  return [...CREATE[kind](name), '--jurisdiction', 'eu']
}

const MAX_QUEUE_PAGES = 50

// `wrangler queues list` has no --json: it prints a box-drawn table, a page at a time. The first row of
// `│`-separated cells is the header; the `jurisdiction` column is there only when the API returns it,
// and an empty cell means the default jurisdiction.
export function parseQueueTable(output) {
  const rows = stripVTControlCharacters(output)
    .split(/\r?\n/)
    .filter((line) => line.trim().startsWith('│'))
  const cells = (line) =>
    line
      .trim()
      .slice(1, -1)
      .split('│')
      .map((cell) => cell.trim())
  const [head, ...data] = rows.map(cells)
  if (!head) return []
  return data.map((row) => {
    const entry = Object.fromEntries(head.map((key, i) => [key, row[i]]))
    if ('jurisdiction' in entry) entry.jurisdiction = entry.jurisdiction || null
    return entry
  })
}

function listQueues(run) {
  const queues = new Map()
  for (let page = 1; page <= MAX_QUEUE_PAGES; page++) {
    const fresh = parseQueueTable(run(['queues', 'list', '--page', String(page)])).filter(
      (queue) => !queues.has(queue.name),
    )
    if (fresh.length === 0) return [...queues.values()]
    for (const queue of fresh) queues.set(queue.name, queue)
  }
  throw new Error(`More than ${MAX_QUEUE_PAGES} pages of queues: raise MAX_QUEUE_PAGES`)
}

// Both lists print the raw API objects; `jurisdiction` is only there if the API returns it.
function listExisting(run) {
  const existing = new Map()
  for (const db of JSON.parse(run(['d1', 'list', '--json'])))
    existing.set(`d1:${db.name}`, { id: db.uuid, entry: db })
  for (const ns of JSON.parse(run(['kv', 'namespace', 'list'])))
    existing.set(`kv:${ns.title}`, { id: ns.id, entry: ns })
  for (const queue of listQueues(run))
    existing.set(`queue:${queue.name}`, { id: queue.id, entry: queue })
  return existing
}

const keyOf = ({ kind, name }) => `${kind}:${name}`

// A reused resource outside the EU would silently break data residency; it cannot be moved, only recreated.
export function checkJurisdictions(resources, { existing, warn }) {
  const unverified = []
  for (const resource of resources) {
    const { entry } = existing.get(keyOf(resource))
    if (!('jurisdiction' in entry)) unverified.push(resource.name)
    else if (entry.jurisdiction !== 'eu')
      throw new Error(
        `${resource.name} exists in jurisdiction "${entry.jurisdiction ?? 'default'}", not "eu": delete and recreate it`,
      )
  }
  if (unverified.length)
    warn(
      `Could not verify the jurisdiction of ${unverified.join(', ')}: the list has no jurisdiction field.`,
    )
}

export function provision(run, warn = console.warn) {
  let existing = listExisting(run)
  checkJurisdictions(
    RESOURCES.filter((r) => existing.has(keyOf(r))),
    { existing, warn },
  )
  const missing = RESOURCES.filter((r) => !existing.has(keyOf(r)))
  for (const resource of missing) run(createArgs(resource))
  if (missing.length) existing = listExisting(run)

  const result = {}
  for (const resource of RESOURCES) {
    const id = existing.get(keyOf(resource))?.id
    if (!id) throw new Error(`${resource.name} not found after creating it`)
    if (resource.kind === 'queue') continue
    result[resource.env] ??= {}
    result[resource.env][resource.binding] = id
  }
  return result
}

function runWrangler(args) {
  return execFileSync(process.execPath, [WRANGLER, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const missing = missingVars(process.env)
  if (missing.length) {
    console.error(`Missing ${missing.join(' and ')}. Usage:
  CLOUDFLARE_API_TOKEN=<one-day token> CLOUDFLARE_ACCOUNT_ID=<id> node scripts/cloudflare/provision/provision.mjs`)
    process.exit(1)
  }
  console.log(JSON.stringify(provision(runWrangler), null, 2))
}
