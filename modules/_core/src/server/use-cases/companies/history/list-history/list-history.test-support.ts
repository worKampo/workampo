import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import type { Company } from '../../units/units.test-support'

// Ticket #595: `GET /api/t/:slug/history` as a browser calls it, and the entries its tests start from. What no route
// writes yet (removing a member, what support does) goes straight into the databases, as the writer will leave it.

type PersonView = {
  userId: string
  name: string | null
  state: 'member' | 'left' | 'deleted'
}
type Named = { id: string; name: string }

export type HistoryItem = {
  id: string
  createdAt: string
  action: string
  area: string
  actor: ({ type: 'person' } & PersonView) | { type: 'support' }
  target: ({ type: 'company' | 'unit' } & Named) | ({ type: 'member' } & PersonView)
  changes: { field: string; type: string; before: unknown; after: unknown }[]
  consequences: { person: PersonView; effect: 'gains' | 'loses'; roleKey: string }[]
  units: Named[]
}
export type HistoryPage = { items: HistoryItem[]; nextCursor: string | null }

// Who asks, and for which company.
export type Caller = { token: string; slug: string }
export type Query = Record<string, string>

export const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
export const daysAgo = (days: number) => minutesAgo(days * 24 * 60)

export function historyCall(
  { token, slug }: Caller,
  { query = {}, method = 'GET', path = '' }: { query?: Query; method?: string; path?: string },
) {
  const search = new URLSearchParams(query).toString()

  return exports.default.fetch(
    `${ORIGIN}/api/t/${slug}/history${path}${search === '' ? '' : `?${search}`}`,
    {
      method,
      headers: {
        'CF-Connecting-IP': newIp(),
        Cookie: `__Host-session=${token}`,
        Origin: ORIGIN,
        ...(method !== 'GET' && { 'Content-Type': 'application/json' }),
      },
      ...(method !== 'GET' && { body: '{}' }),
    },
  )
}

export async function historyPage(caller: Caller, query: Query = {}): Promise<HistoryPage> {
  const response = await historyCall(caller, { query })
  expect(response.status).toBe(200)

  return response.json<HistoryPage>()
}

export const idsOf = (page: HistoryPage) => page.items.map((item) => item.id)

// Every page of a query, following its cursor, each as the ids it brought.
export async function idsByPage(caller: Caller, query: Query) {
  const pages: string[][] = []
  let cursor: string | null = null
  do {
    const page: HistoryPage = await historyPage(caller, { ...query, ...(cursor && { cursor }) })
    pages.push(idsOf(page))
    cursor = page.nextCursor
    expect(pages.length, 'the cursor never ends').toBeLessThan(50)
  } while (cursor !== null)

  return pages
}

type TouchedUnit = { id: string; name: string | null }

export type NewEntry = {
  id?: string
  at: string
  actorId: string
  action?: string
  target: { type: 'company' | 'unit' | 'member'; id: string }
  changes?: { field: string; type: string; before: string | null; after: string | null }[]
  consequences?: { userId: string; effect: 'gains' | 'loses'; roleKey: string }[]
  // Shared by the entries of one action; each has its own unless it is given.
  requestId?: string
  // The root goes above on its own.
  direct?: TouchedUnit[]
  above?: TouchedUnit[]
}

const COLUMNS =
  'id, tenant_id, actor_id, action, target_type, target_id, changes, consequences, request_id, created_at'

const values = (company: Company, { id, entry }: { id: string; entry: NewEntry }) => [
  id,
  company.id,
  entry.actorId,
  entry.action ?? 'core.units.renamed',
  entry.target.type,
  entry.target.id,
  JSON.stringify(entry.changes ?? []),
  JSON.stringify(entry.consequences ?? []),
  entry.requestId ?? `request-${id}`,
  entry.at,
]

// Entries of people, in the company's shard, with the units each touches. Their ids, in the order given.
export async function insertEntries(company: Company, entries: readonly NewEntry[]) {
  const identified = entries.map((entry) => ({ id: entry.id ?? crypto.randomUUID(), entry }))
  const event = env.DB_SHARD_1.prepare(
    `INSERT INTO core_audit_events (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const unit = env.DB_SHARD_1.prepare(
    'INSERT INTO core_audit_event_units (event_id, tenant_id, unit_id, unit_name, is_direct, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
  const written = await env.DB_SHARD_1.batch(
    identified.flatMap(({ id, entry }) => {
      const direct = entry.direct ?? []
      const rootIsDirect = direct.some((touched) => touched.id === company.id)
      const above = [...(entry.above ?? []), ...(rootIsDirect ? [] : [rootUnit(company)])]
      const row = (touched: TouchedUnit, isDirect: number) =>
        unit.bind(id, company.id, touched.id, touched.name, isDirect, entry.at)

      return [
        event.bind(...values(company, { id, entry })),
        ...direct.map((touched) => row(touched, 1)),
        ...above.map((touched) => row(touched, 0)),
      ]
    }),
  )
  expect(written.every((result) => result.meta.changes === 1)).toBe(true)

  return identified.map(({ id }) => id)
}

export async function insertEntry(company: Company, entry: NewEntry) {
  return (await insertEntries(company, [entry]))[0] as string
}

// The root, whose name the shard keeps null.
const rootUnit = (company: Company): TouchedUnit => ({ id: company.id, name: null })

// Something support did in the company, with its reason: in the global database.
export async function insertSupportEntry(
  company: Company,
  {
    actorId,
    reason,
    at,
    requestId,
    action = 'core.support.entered',
    id = crypto.randomUUID(),
    target = { type: 'company', id: company.id },
  }: SupportEntry,
) {
  const entry = { at, actorId, action, target, ...(requestId && { requestId }) }
  const { meta } = await env.DB_GLOBAL.prepare(
    `INSERT INTO core_audit_event_support (${COLUMNS}, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(...values(company, { id, entry }), reason)
    .run()
  expect(meta.changes).toBe(1)

  return id
}

type SupportEntry = {
  actorId: string
  reason: string
  at: string
  id?: string
  action?: string
  requestId?: string
  target?: NewEntry['target']
}
