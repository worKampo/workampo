import { env, exports } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { me, sessionToken, signIn } from '../../../access/access.test-support'

// What the tests of GET /api/companies share: sessions, the list and companies written directly.

const ORIGIN = 'https://app.test'
export const AT = '2026-11-25T00:00:00.000Z'

export type Role = 'owner' | 'admin' | 'member' | 'viewer'
// Ticket #447 adds `role`: what the list gives before it is optional here, so the old tests still read it.
export type Item = { name: string; slug: string; url: string; role?: Role | null }
type CompanyStatus = 'active' | 'trialing' | 'deleting'
export type MemberStatus = 'active' | 'suspended' | 'leaving'

export async function newSession() {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const { id } = await (await me(token)).json<{ id: string }>()

  return { token, userId: id }
}

export const list = (token: string | undefined, query = '') =>
  exports.default.fetch(`${ORIGIN}/api/companies${query}`, {
    headers: token ? { Cookie: `__Host-session=${token}` } : {},
  })

export async function page(token: string, query = '') {
  const response = await list(token, query)
  expect(response.status).toBe(200)

  return response.json<{
    items: Item[]
    total: number
    counts: Record<string, Record<string, number>>
  }>()
}

export const slugs = (items: Item[]) => items.map((item) => item.slug)
export const random = () => crypto.randomUUID().slice(0, 8)

// A company in the global database with this user's index row (`core_user_membership`), written directly:
// the list reads only these two tables, and statuses no endpoint sets yet can be given.
export async function addCompany(
  userId: string,
  {
    name,
    slug = `co-${random()}`,
    status = 'active',
    memberStatus = 'active',
  }: { name: string; slug?: string; status?: CompanyStatus; memberStatus?: MemberStatus },
) {
  const id = crypto.randomUUID()
  await env.DB_GLOBAL.batch([
    env.DB_GLOBAL.prepare(
      "INSERT INTO core_companies (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'shard-1', ?, ?, ?, ?)",
    ).bind(id, slug, name, status, AT, AT, userId),
    env.DB_GLOBAL.prepare(
      'INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)',
    ).bind(crypto.randomUUID(), id, userId, memberStatus, AT, AT, userId),
  ])

  return { id, slug }
}
