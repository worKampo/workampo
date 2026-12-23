import type { Company } from '../structure.test-support'

// Ticket #462, Empresa › Historial. Changes dated in the past, written into the web suite's local shard: no
// request writes an entry with a chosen date.

// As in structure.test-support.ts: the web suite's own local state, from apps/api.
const API_DIR = '../api'
const PERSIST = '.wrangler/e2e-web'
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js'
const CHILD_PROCESS: string = 'node:child_process'
const PROCESS: string = 'node:process'
type ChildProcess = {
  execFileSync: (file: string, args: string[], options: { encoding: 'utf8'; cwd: string }) => string
}
// A command line has a length limit on Windows.
const BATCH = 20

async function sql(command: string) {
  const { execFileSync }: ChildProcess = await import(CHILD_PROCESS)
  const { execPath }: { execPath: string } = await import(PROCESS)
  execFileSync(
    execPath,
    [
      WRANGLER,
      'd1',
      'execute',
      'shard-1-local',
      '--local',
      '--persist-to',
      PERSIST,
      '--command',
      command,
    ],
    { encoding: 'utf8', cwd: API_DIR },
  )
}

// One «renamed a unit» by `actorId` for each name, a minute apart and the first one the newest. Each name is what
// its row says under «Dónde».
export async function insertRenames(
  company: Company,
  { actorId, names }: { actorId: string; names: readonly string[] },
) {
  const entries = names.map((name, index) => ({
    name,
    id: crypto.randomUUID(),
    unitId: crypto.randomUUID(),
    at: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
  }))
  for (let start = 0; start < entries.length; start += BATCH) {
    const batch = entries.slice(start, start + BATCH)
    const events = batch.map(
      ({ id, unitId, at }) =>
        `('${id}', '${company.id}', '${actorId}', 'core.units.renamed', 'unit', '${unitId}', '[]', '[]', 'request-${id}', '${at}')`,
    )
    const units = batch.flatMap(({ id, unitId, name, at }) => [
      `('${id}', '${company.id}', '${unitId}', '${name}', 1, '${at}')`,
      `('${id}', '${company.id}', '${company.id}', NULL, 0, '${at}')`,
    ])
    await sql(
      [
        `INSERT INTO core_audit_events (id, tenant_id, actor_id, action, target_type, target_id, changes, consequences, request_id, created_at) VALUES ${events.join(', ')}`,
        `INSERT INTO core_audit_event_units (event_id, tenant_id, unit_id, unit_name, is_direct, created_at) VALUES ${units.join(', ')}`,
      ].join('; '),
    )
  }
}
