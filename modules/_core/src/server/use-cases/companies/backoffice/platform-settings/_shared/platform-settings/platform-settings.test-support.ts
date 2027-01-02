import { env } from 'cloudflare:workers'
import { expect } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { bo, staffInside } from '../../../../../access/staff.test-support'

// Ticket #828: the settings as the backoffice asks for them and changes them.

export type Setting = {
  id: string
  key: string
  for: string
  company: { id: string; name: string } | null
  person: { id: string; name: string | null; email: string } | null
  value: number | null
  version: number
  lastChange: { at: string; by: string | null; reason: string | null } | null
}
export type SettingRecord = Setting & {
  general: number | null
  history: { by: string | null; reason: string | null; step: object }[]
}
export type LimitUse = Setting & {
  general: number | null
  used: number | null
  level: string
  request: { id: string; asked: number; purpose: string | null; by: string | null } | null
}
type Asking = {
  count: number
  first: { name: string; key: string; asked: number; had: number } | null
}
export type Pending = { companies: Asking; people: Asking }
export type RecordEntry = { id: string; setting: { key: string; step: object } | null }
export type Listed = {
  items: Setting[]
  total: number
  counts: Record<string, Record<string, number>>
  companies: { id: string; name: string }[]
}

export const PEOPLE = 'core.max-people'
export const PLACES = 'core.max-places'
export const OWNED = 'core.max-owned'
export const VIEWS = 'core.max-views'

export async function forgetSettings() {
  await env.DB_GLOBAL.batch(
    [
      'core_platform_setting',
      'core_audit_event_staff',
      'core_audit_event_support',
      'core_user_membership',
      'core_company',
    ].map((table) => env.DB_GLOBAL.prepare(`DELETE FROM ${table}`)),
  )
}

// The requests of someone of the team with that role.
export async function settingsAs(role: StaffRole) {
  const { cookie, email } = await staffInside(role)
  const body = async <T>(response: Response, status = 200) => {
    expect(response.status).toBe(status)

    return response.json<T>()
  }
  const create = (
    input: object,
    { key = crypto.randomUUID() as string }: { key?: string | undefined } = {},
  ) =>
    bo('/settings', {
      method: 'POST',
      cookie,
      headers: { 'Idempotency-Key': key },
      body: { companyId: null, personId: null, reason: 'Crecen', ...input },
    })
  const change = (id: string, input: { value: unknown; reason?: string; version?: number }) =>
    bo(`/settings/${id}`, { method: 'PATCH', cookie, body: { reason: 'Por su plan', ...input } })

  return {
    email,
    create,
    change,
    remove: (id: string, input: { reason?: string; version?: number } = {}) =>
      bo(`/settings/${id}/remove`, {
        method: 'POST',
        cookie,
        body: { reason: 'Ya no hace falta', ...input },
      }),
    decline: (id: string, reason: unknown = 'No cabe en tu plan') =>
      bo(`/requests/${id}/decline`, { method: 'POST', cookie, body: { reason } }),
    pending: async () => body<Pending>(await bo('/requests', { cookie })),
    created: async (input: object) => body<SettingRecord>(await create(input), 201),
    changed: async (
      id: string,
      input: { value: number | null; reason?: string; version?: number },
    ) => body<SettingRecord>(await change(id, input)),
    list: async (query = '') => body<Listed>(await bo(`/settings${query}`, { cookie })),
    record: async (id: string) => body<SettingRecord>(await bo(`/settings/${id}`, { cookie })),
    ask: (id: string) => bo(`/settings/${id}`, { cookie }),
    // `owner`: `companies/<id>` or `users/<id>`.
    limitsOf: async (owner: string) =>
      (await body<{ items: LimitUse[] }>(await bo(`/${owner}/limits`, { cookie }))).items,
    askLimits: (owner: string) => bo(`/${owner}/limits`, { cookie }),
    historyOf: async (owner: string) =>
      (await body<{ items: RecordEntry[] }>(await bo(`/${owner}/history`, { cookie }))).items,
    askHistory: (owner: string) => bo(`/${owner}/history`, { cookie }),
  }
}
