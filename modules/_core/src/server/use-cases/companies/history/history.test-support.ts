import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import {
  newSession,
  newSlug,
  ORIGIN,
  post,
  valid,
} from '../creation/create-company/create-company.test-support'
import { deactivateApi } from '../units/deactivate-unit/deactivate-unit.test-support'
import { addMember, type Company, seedNorthwind, unitsApi } from '../units/units.test-support'

// Ticket #75: the entries of a company's history, read straight from its shard and not through the route that lists them (#595).

type EntryRow = {
  id: string
  tenant_id: string
  actor_id: string
  action: string
  target_type: string
  target_id: string
  changes: string
  consequences: string
  request_id: string
  created_at: string
}

type EntryUnit = {
  event_id: string
  tenant_id: string
  unit_id: string
  unit_name: string
  is_direct: number
  created_at: string
}

export type Entry = Omit<EntryRow, 'changes' | 'consequences'> & {
  changes: { field: string; type: string; before: string | null; after: string | null }[]
  consequences: { userId: string; effect: 'gains' | 'loses'; roleKey: string }[]
  units: EntryUnit[]
}

// The company's rows as they are stored. The units come by their entry, whatever tenant they say they are of.
export async function historyRows(tenantId: string) {
  const [entries, units] = await Promise.all([
    env.DB_SHARD_1.prepare(
      'SELECT * FROM core_audit_events WHERE tenant_id = ? ORDER BY created_at, id',
    )
      .bind(tenantId)
      .all<EntryRow>(),
    env.DB_SHARD_1.prepare(
      'SELECT u.* FROM core_audit_event_units u JOIN core_audit_events e ON e.id = u.event_id WHERE e.tenant_id = ?',
    )
      .bind(tenantId)
      .all<EntryUnit>(),
  ])

  return { entries: entries.results, units: units.results }
}

export async function entriesOf(tenantId: string): Promise<Entry[]> {
  const { entries, units } = await historyRows(tenantId)

  return entries.map((entry) => ({
    ...entry,
    changes: JSON.parse(entry.changes),
    consequences: JSON.parse(entry.consequences),
    units: units.filter((unit) => unit.event_id === entry.id),
  }))
}

// The entries of the structure: without the two that creating the company leaves.
export async function unitEntries(company: Company) {
  return (await entriesOf(company.id)).filter((entry) => entry.action.startsWith('core.units.'))
}

export const actionsOf = (entries: readonly Entry[]) => entries.map((entry) => entry.action).sort()

export function onlyEntry(entries: readonly Entry[], action: string) {
  const found = entries.filter((entry) => entry.action === action)
  expect(found, action).toHaveLength(1)

  return found[0] as Entry
}

// What an entry touches: the names of its direct units and of those above them.
export function unitNames(entry: Entry) {
  const named = (direct: number) =>
    entry.units
      .filter((unit) => unit.is_direct === direct)
      .map((unit) => unit.unit_name)
      .sort()

  return { direct: named(1), above: named(0) }
}

// Northwind, created and owned by Ana, with the units of the examples and Luis, an admin of the whole company.
export async function northwind() {
  const owner = await newSession()
  const response = await post(owner.token, { body: { ...valid, slug: newSlug() } })
  expect(response.status).toBe(201)
  const company = await response.json<Company>()
  const tree = await seedNorthwind(company)
  const luis = await addMember(company, { roles: [{ role: 'admin' }], name: 'Luis' })

  return {
    owner,
    company,
    tree,
    luis,
    units: unitsApi(luis.token, company.slug),
    activation: deactivateApi(luis.token, company.slug),
  }
}

// PATCH of a unit with headers of its own, such as the CF-Ray that Cloudflare adds in production.
export function patchUnit(
  { token, company, id }: { token: string; company: Company; id: string },
  { body, headers = {} }: { body: unknown; headers?: Record<string, string> },
) {
  return exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/units/${id}`, {
    method: 'PATCH',
    headers: {
      'CF-Connecting-IP': newIp(),
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

// Runs `run` while the shard refuses one write, as a database failure would: `write` is the event of the trigger
// (`UPDATE ON core_units`) and `when` limits it to the rows of the test.
export async function whileFailing(
  { write, when }: { write: string; when: string },
  run: () => Promise<void>,
) {
  await env.DB_SHARD_1.prepare(
    `CREATE TRIGGER history_failure BEFORE ${write} WHEN ${when} BEGIN SELECT RAISE(ABORT, 'history test failure'); END`,
  ).run()
  try {
    await run()
  } finally {
    await env.DB_SHARD_1.prepare('DROP TRIGGER history_failure').run()
  }
}
