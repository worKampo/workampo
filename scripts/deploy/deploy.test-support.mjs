export const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
export const DEPLOYED = 'ffffffffffffffffffffffffffffffffffffffff'

export const SAMPLE_CONFIG = `{
  // Top level is local only.
  "$schema": "../../node_modules/wrangler/config-schema.json",
  "name": "app-local",
  "d1_databases": [{ "binding": "DB_GLOBAL", "database_name": "global-local" }],
  /* Each environment repeats its bindings. */
  "env": {
    "stg": {
      "vars": { "URL": "https://example.com/a//b", "MIN_CLIENT_VERSION": "2026-01-01T00:00:00Z" },
      "d1_databases": [
        { "binding": "DB_GLOBAL", "database_name": "global-stg" },
        { "binding": "DB_SHARD_1", "database_name": "shard-1-stg" }
      ]
    },
    "prod": {
      "vars": { "MIN_CLIENT_VERSION": "2026-01-01T00:00:00Z" },
      "d1_databases": [{ "binding": "DB_GLOBAL", "database_name": "global-prod" }]
    }
  }
}`

// The tree ids of the SPA inputs, as `git ls-tree HEAD -- <inputs>` prints them.
const LS_TREE = [
  '040000 tree 1111111111111111111111111111111111111111\tapps/web',
  '040000 tree 2222222222222222222222222222222222222222\tpackages/domain',
  '',
].join('\n')

export function fakeIo({
  deployed = DEPLOYED,
  affected = ['@workampo/api'],
  subject = 'feat: x (#12)',
  env = {},
  tip = SHA,
  affectedAfter = [],
  onMaster = true,
  shallow = false,
  mergeBaseStatus = 1,
  config = SAMPLE_CONFIG,
  lsTree = LS_TREE,
  lastSpaCommit = '2026-01-01T10:00:00+01:00',
  // The tags of the published versions, oldest first; an Error when they cannot be read.
  versions = [],
  // Those of them uploaded and never deployed.
  neverServed = [],
} = {}) {
  const calls = []
  const io = {
    env,
    log: () => {},
    readFile: () => config,
    migrationFiles: () => [],
    seedFiles: () => [],
    removeMaps: (dir) => calls.push({ command: 'removeMaps', args: [dir] }),
    assertNoFakeProvider: (dir) => calls.push({ command: 'assertNoFakeProvider', args: [dir] }),
    deployedSha: async () => deployed,
    // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
    run: (command, args, options) => {
      calls.push({ command, args, options })
      if (command === 'git' && args[0] === 'rev-parse' && args[1] === '--verify') return `${tip}\n`
      if (command === 'git' && args[0] === 'rev-parse' && args[1] === '--is-shallow-repository')
        return `${shallow}\n`
      if (command === 'git' && args[0] === 'rev-parse') return `${SHA}\n`
      if (command === 'git' && args[0] === 'merge-base' && !onMaster)
        throw Object.assign(new Error(`exit ${mergeBaseStatus}`), { status: mergeBaseStatus })
      if (command === 'git' && args[0] === 'ls-tree') return lsTree
      if (command === 'git' && args[0] === 'log' && args.includes('--format=%cI'))
        return `${lastSpaCommit}\n`
      if (command === 'git' && args[0] === 'log') return `${subject}\n`
      if (command === 'turbo') {
        const names = args.includes(`...[${SHA}...${tip}]`) ? affectedAfter : affected
        return JSON.stringify({ packages: { items: names.map((name) => ({ name })) } })
      }
      if (command === 'wrangler' && args[0] === 'versions') {
        if (versions instanceof Error) throw versions
        return JSON.stringify(
          versions.map((tag, i) => ({ id: `v${i}`, annotations: { 'workers/tag': tag } })),
        )
      }
      if (command === 'wrangler' && args[0] === 'deployments') {
        const ids = versions.map((_, i) => `v${i}`)
        const served = ids.filter((_, i) => !neverServed.includes(versions[i]))
        return JSON.stringify(
          served.map((id) => ({ versions: [{ version_id: id, percentage: 100 }] })),
        )
      }
      // A database with no tables yet.
      if (command === 'wrangler' && args.includes('--json')) return '[{ "results": [] }]'
      return ''
    },
  }
  return { io, calls }
}

export const deploysOf = (calls) =>
  calls.filter((c) => c.command === 'wrangler' && c.args[0] === 'deploy')
