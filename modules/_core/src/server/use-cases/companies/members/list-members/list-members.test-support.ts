import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import type { Company } from '../../units/units.test-support'

// Ticket #410: `GET /api/t/:slug/members`, the list of Empresa › Equipo, as a browser asks for it.

const ROLES = ['owner', 'admin', 'member', 'viewer', 'none'] as const

type MemberRow = {
  userId: string
  name: string | null
  email: string
  avatarKey: string | null
  access: { roleKey: string; unit: { id: string; name: string; isRoot: boolean } } | null
  accesses: number
  hasAccessOutside: boolean
}
type MembersPage = {
  items: MemberRow[]
  total: number
  counts: { role?: Partial<Record<(typeof ROLES)[number], number>> }
}

type Asked = { token: string; company: Company; query?: Record<string, string> }

export const askMembers = ({ token, company, query = {} }: Asked) =>
  exports.default.fetch(
    `${ORIGIN}/api/t/${company.slug}/members?${new URLSearchParams(query).toString()}`,
    { headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${token}`, Origin: ORIGIN } },
  )

export async function members(asked: Asked) {
  const response = await askMembers(asked)
  expect(response.status).toBe(200)

  return response.json<MembersPage>()
}

export const namesOf = (page: MembersPage) => page.items.map((item) => item.name)

export function rowOf(page: MembersPage, { userId }: { userId: string }) {
  const row = page.items.find((item) => item.userId === userId)
  if (!row) throw new Error(`${userId} is not in the list`)

  return row
}

// The figures of every role; one the answer leaves out is a zero.
export const roleCounts = ({ counts }: MembersPage) =>
  Object.fromEntries(ROLES.map((role) => [role, counts.role?.[role] ?? 0]))

export async function setMember(
  company: Company,
  {
    memberId,
    ...columns
  }: { memberId: string; name?: string | null; email?: string; status?: string },
) {
  const names = Object.keys(columns)
  const { meta } = await env.DB_SHARD_1.prepare(
    `UPDATE core_members SET ${names.map((name) => `${name} = ?`).join(', ')} WHERE tenant_id = ? AND id = ?`,
  )
    .bind(...Object.values(columns), company.id, memberId)
    .run()
  expect(meta.changes).toBe(1)
}

export async function turnOff(company: Company, unitId: string) {
  await env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE tenant_id = ? AND id = ?')
    .bind(company.id, unitId)
    .run()
}
