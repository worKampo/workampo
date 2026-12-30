import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { me, sessionToken, signIn } from '../../../access/access.test-support'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import type { Company } from '../../units/units.test-support'
import { emailFor, inviteOne, tokenOf } from './invitations-api.test-support'

// Ticket #412: the link of an invitation, as the page of whoever got it calls the API.

const post = (path: string, { token, session }: { token: unknown; session?: string | undefined }) =>
  exports.default.fetch(`${ORIGIN}/api/invitations/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': newIp(),
      Origin: ORIGIN,
      ...(session && { Cookie: `__Host-session=${session}` }),
    },
    body: JSON.stringify({ token }),
  })

export const openLink = (token: unknown, session?: string) => post('open', { token, session })
export const acceptLink = (token: unknown, session?: string) => post('accept', { token, session })

export async function opened(token: string, session?: string) {
  const response = await openLink(token, session)
  if (response.status !== 200) throw new Error(`opening the link answered ${response.status}`)

  return response.json<Record<string, unknown>>()
}

// An account with that email, with its name unless `name` is null.
export async function account(email: string, name: string | null = 'Ana') {
  const session = sessionToken(await signIn({ email }))
  const { id } = await (await me(session)).json<{ id: string }>()
  await env.DB_GLOBAL.prepare('UPDATE core_user SET name = ? WHERE id = ?').bind(name, id).run()

  return { session, userId: id }
}

// Northwind, whose owner Ana invited someone to Almacén Norte as a member.
export async function invitedToNorthwind({
  roleKey = 'member',
  unitId,
}: {
  roleKey?: string
  unitId?: string
} = {}) {
  const northwind = await northwindWithPeople()
  const { owner, company, tree } = northwind
  const asOwnerToken = { token: owner.token, company }
  const invitation = await inviteOne(asOwnerToken, {
    email: emailFor('ana'),
    roleKey,
    unitId: unitId ?? tree.almacenNorte.id,
  })

  return { ...northwind, asOwnerToken, invitation, link: tokenOf(invitation) }
}

export const setCompanyStatus = (company: Company, status: string) =>
  env.DB_GLOBAL.prepare('UPDATE core_companies SET status = ? WHERE id = ?')
    .bind(status, company.id)
    .run()

export const switchUnitOff = (unitId: string) =>
  env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?').bind(unitId).run()

export async function membersOf(company: Company, userId: string) {
  const [members, memberships] = await Promise.all([
    env.DB_SHARD_1.prepare('SELECT * FROM core_members WHERE tenant_id = ? AND user_id = ?')
      .bind(company.id, userId)
      .all<Record<string, unknown>>(),
    env.DB_GLOBAL.prepare('SELECT * FROM core_user_membership WHERE tenant_id = ? AND user_id = ?')
      .bind(company.id, userId)
      .all<Record<string, unknown>>(),
  ])

  return { members: members.results, memberships: memberships.results }
}
