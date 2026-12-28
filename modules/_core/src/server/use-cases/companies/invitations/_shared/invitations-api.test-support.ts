import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import { emailOf } from '../../history/history.people.test-support'
import { setMember } from '../../members/list-members/list-members.test-support'
import type { Company, Person } from '../../units/units.test-support'

// Ticket #411: the invitations API (`/api/t/:slug/invitations`) as a browser calls it, and the rows of the company's
// shard its tests read, or write when no route does it: time passing, an invitation accepted, a second access.

export const DAY = 24 * 60 * 60 * 1000
export const HOUR = 60 * 60 * 1000

export type Item = { email: string; roleKey: string; unitId: string }
type Access = { roleKey: string; unit: { id: string; name: string; isRoot: boolean } }
export type Invitation = {
  id: string
  altKey: string
  email: string
  link: string | null
  expiresAt: string
  createdAt: string
  invitedBy: { userId: string; name: string | null } | null
  hasOneAccess: boolean
  accesses: Access[]
}

export type Caller = { token: string; company: Company }
// The environment's numbers, set on each request so that no test leans on the values of a deployment: how many people
// a company invites in a window, and how long an invitation waits between two renewals.
export type Limits = { limit?: number; wait?: number }

type Call = { method?: string; path?: string; body?: unknown; key?: string | null }

export function invitationsApi(
  { token, company }: Caller,
  { limit = 1000, wait = 3600 }: Limits = {},
) {
  const app = createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] })
  const bindings = Object.assign({}, env, {
    RATE_LIMIT_CHANGES_PER_COMPANY: String(limit),
    RATE_LIMIT_WINDOW_SECONDS: String(wait),
  })
  const call = async ({ method = 'GET', path = '', body, key = null }: Call) =>
    app.request(
      `${ORIGIN}/api/t/${company.slug}/invitations${path}`,
      {
        method,
        headers: {
          'CF-Connecting-IP': newIp(),
          Origin: ORIGIN,
          Cookie: `__Host-session=${token}`,
          ...(key !== null && { 'Idempotency-Key': key }),
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      },
      bindings,
    )

  return {
    send: (body: unknown) => call({ method: 'POST', body, key: crypto.randomUUID() }),
    // A fresh Idempotency-Key unless the caller passes one; `null` sends none.
    create: (items: readonly Item[], key: string | null = crypto.randomUUID()) =>
      call({ method: 'POST', body: { items }, key }),
    readLimit: () => call({ path: '/limit' }),
    read: (id: string) => call({ path: `/${id}` }),
    renew: (id: string) => call({ method: 'POST', path: `/${id}/renew` }),
    cancel: (id: string) => call({ method: 'POST', path: `/${id}/cancel` }),
    call,
  }
}

// A new address each time: the accounts of the other tests of the file stay.
export const emailFor = (name: string) =>
  `${name}.${crypto.randomUUID().slice(0, 8)}@northwind.example`

export const itemFor = (
  unitId: string,
  { name = 'ana', roleKey = 'member' }: { name?: string; roleKey?: string } = {},
): Item => ({ email: emailFor(name), roleKey, unitId })

export async function invite(caller: Caller, items: readonly Item[]) {
  const response = await invitationsApi(caller).create(items)
  expect(response.status).toBe(201)

  return (await response.json<{ items: Invitation[] }>()).items
}

export async function inviteOne(caller: Caller, item: Item) {
  const [invitation] = await invite(caller, [item])
  if (!invitation) throw new Error('the creation answered no invitation')

  return invitation
}

export async function readInvitation(caller: Caller, id: string) {
  const response = await invitationsApi(caller).read(id)
  expect(response.status).toBe(200)

  return response.json<Invitation>()
}

// The token of a link: what follows `/invite/`.
export function tokenOf({ link }: Pick<Invitation, 'link'>) {
  const token = /\/invite\/([A-Za-z0-9_-]+)$/.exec(link ?? '')?.[1]
  if (!token) throw new Error(`no token in ${link}`)

  return token
}

export type InvitationRow = {
  id: string
  tenant_id: string
  email: string
  token: string | null
  status: 'pending' | 'accepted' | 'cancelled'
  invited_by_user_id: string
  accepted_user_id: string | null
  expires_at: string
  renewed_at: string | null
  created_at: string
}

export async function invitationRows(company: Company) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT * FROM core_invitation WHERE tenant_id = ? ORDER BY created_at, id',
  )
    .bind(company.id)
    .all<InvitationRow>()

  return results
}

export async function rowOfInvitation(company: Company, id: string) {
  const row = (await invitationRows(company)).find((invitation) => invitation.id === id)
  if (!row) throw new Error(`no invitation ${id}`)

  return row
}

type Columns = Partial<
  Pick<
    InvitationRow,
    'status' | 'accepted_user_id' | 'expires_at' | 'renewed_at' | 'created_at' | 'token'
  >
>

export async function setInvitation(
  company: Company,
  { id, ...columns }: { id: string } & Columns,
) {
  const names = Object.keys(columns)
  const { meta } = await env.DB_SHARD_1.prepare(
    `UPDATE core_invitation SET ${names.map((name) => `${name} = ?`).join(', ')} WHERE tenant_id = ? AND id = ?`,
  )
    .bind(...Object.values(columns), company.id, id)
    .run()
  expect(meta.changes).toBeGreaterThan(0)
}

export const ago = (milliseconds: number) => new Date(Date.now() - milliseconds).toISOString()

// The invitation as it is `days` days after being created.
export const age = (company: Company, { id, days }: { id: string; days: number }) =>
  setInvitation(company, { id, created_at: ago(days * DAY), expires_at: ago((days - 7) * DAY) })

// As accepting it will leave it (#412): no token, and who joined with it.
export const accept = (company: Company, { id, userId }: { id: string; userId: string }) =>
  setInvitation(company, { id, status: 'accepted', token: null, accepted_user_id: userId })

// A second access of an invitation, with no entry in the history.
export async function addAccess(
  company: Company,
  { id, roleKey, unitId }: { id: string; roleKey: string; unitId: string },
) {
  await env.DB_SHARD_1.prepare(
    'INSERT INTO core_invitation_access (id, tenant_id, invitation_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), company.id, id, roleKey, unitId, ago(0))
    .run()
}

// The person's email in the company made that of their account, so that either of the two finds them.
export async function memberEmail(company: Company, person: Person) {
  const email = await emailOf(person.userId)
  await setMember(company, { memberId: person.memberId, email })

  return email
}
