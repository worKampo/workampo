import { type APIRequestContext, expect } from '@playwright/test'
import { addNamedMember, type ownNorthwind, sql } from '../units/units.test-support'

// Ticket #595: the history of a company as a signed-in person asks for it, and the entries no endpoint writes yet
// (removing a member, what support does), written into the local databases.

export const LOCAL_ONLY = 'other people and their entries are written into the local databases'

type Company = Awaited<ReturnType<typeof ownNorthwind>>['company']
type Role = Parameters<typeof addNamedMember>[1]['roles'][number]
type Item = {
  id: string
  createdAt: string
  action: string
  actor: { type: string; userId?: string; name?: string | null; state?: string }
  target: { type: string; id?: string; userId?: string; name: string | null; state?: string }
}
type Page = { items: Item[]; nextCursor: string | null }

export const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

export const askHistory = (
  api: APIRequestContext,
  { slug, query = {} }: { slug: string; query?: Record<string, string> },
) => api.get(`/api/t/${slug}/history`, { params: query })

export async function readHistory(
  api: APIRequestContext,
  asked: { slug: string; query?: Record<string, string> },
) {
  const response = await askHistory(api, asked)
  expect(response.status()).toBe(200)

  return (await response.json()) as Page
}

export const idsOf = (page: Page) => page.items.map((item) => item.id)

// Another person of the company, signed in, with their account.
export async function person(company: Company, { name, roles }: { name: string; roles: Role[] }) {
  const { api, memberId } = await addNamedMember(company, { roles, name })
  const { id: userId, email } = (await (await api.get('/api/me')).json()) as {
    id: string
    email: string
  }

  return { api, memberId, userId, email, name }
}

type Entry = {
  at: string
  actorId: string
  action: string
  target: { type: 'company' | 'unit' | 'member'; id: string }
  // By name, the units it touches and those above them; the root is always there.
  direct?: { id: string; name: string }[]
  above?: { id: string; name: string }[]
}

const EVENT_COLUMNS =
  'id, tenant_id, actor_id, action, target_type, target_id, changes, consequences, request_id, created_at'
const quoted = (values: (string | null)[]) =>
  values.map((value) => (value === null ? 'NULL' : `'${value.replaceAll("'", "''")}'`)).join(', ')

const eventRow = (company: Company, { id, entry }: { id: string; entry: Entry }) =>
  quoted([
    id,
    company.id,
    entry.actorId,
    entry.action,
    entry.target.type,
    entry.target.id,
    '[]',
    '[]',
    `request-${id}`,
    entry.at,
  ])

// Entries of people, in the company's shard. Their ids, in the order given.
export async function insertEntries(company: Company, entries: readonly Entry[]) {
  const identified = entries.map((entry) => ({ id: crypto.randomUUID(), entry }))
  const events = identified.map((row) => `(${eventRow(company, row)})`)
  const units = identified.flatMap(({ id, entry }) => {
    const row = (unit: { id: string; name: string | null }, isDirect: 0 | 1) =>
      `(${quoted([id, company.id, unit.id, unit.name])}, ${isDirect}, '${entry.at}')`

    return [
      ...(entry.direct ?? []).map((unit) => row(unit, 1)),
      ...[...(entry.above ?? []), { id: company.id, name: null }].map((unit) => row(unit, 0)),
    ]
  })
  await sql(
    'shard-1-local',
    [
      `INSERT INTO core_audit_events (${EVENT_COLUMNS}) VALUES ${events.join(', ')}`,
      `INSERT INTO core_audit_event_units (event_id, tenant_id, unit_id, unit_name, is_direct, created_at) VALUES ${units.join(', ')}`,
    ].join('; '),
  )

  return identified.map(({ id }) => id)
}

// Support entering the company with a reason, in the global database.
export async function insertSupportEntry(
  company: Company,
  { actorId, reason, at }: { actorId: string; reason: string; at: string },
) {
  const id = crypto.randomUUID()
  const target = { type: 'company', id: company.id } as const
  const row = eventRow(company, {
    id,
    entry: { at, actorId, action: 'core.support.entered', target },
  })
  await sql(
    'global-local',
    `INSERT INTO core_audit_event_support (${EVENT_COLUMNS}, reason) VALUES (${row}, ${quoted([reason])})`,
  )

  return id
}

// Removed from the company and, after it, with the account deleted.
export async function leaveAndDeleteAccount({
  memberId,
  userId,
}: {
  memberId: string
  userId: string
}) {
  await sql(
    'shard-1-local',
    `DELETE FROM core_assignments WHERE member_id = '${memberId}'; DELETE FROM core_members WHERE id = '${memberId}'`,
  )
  await sql(
    'global-local',
    [
      `DELETE FROM core_user_membership WHERE id = '${memberId}'`,
      `DELETE FROM core_user_session WHERE user_id = '${userId}'`,
      `DELETE FROM core_user_identity WHERE user_id = '${userId}'`,
      `DELETE FROM core_user WHERE id = '${userId}'`,
    ].join('; '),
  )
}

// Ticket #596: the record of an entry and the summary of a person.

export const askEntry = (api: APIRequestContext, { slug, id }: { slug: string; id: string }) =>
  api.get(`/api/t/${slug}/history/${id}`)

export const askPerson = (
  api: APIRequestContext,
  { slug, userId }: { slug: string; userId: string },
) => api.get(`/api/t/${slug}/people/${userId}`)

// Out of the company, with the account kept.
export async function leaveCompany({ memberId }: { memberId: string }) {
  await sql(
    'shard-1-local',
    `DELETE FROM core_assignments WHERE member_id = '${memberId}'; DELETE FROM core_members WHERE id = '${memberId}'`,
  )
  await sql('global-local', `DELETE FROM core_user_membership WHERE id = '${memberId}'`)
}
