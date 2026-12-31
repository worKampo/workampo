import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import { allAccesses } from '../../members/_shared/members.test-support'
import type { Company } from '../../units/units.test-support'

// Ticket #360: the ownership of a company as a browser passes it, and what each database says of it.

export const TRANSFERRED = 'core.members.ownership_transferred'

export const transfer = ({ token, company }: { token?: string; company: Company }, body: unknown) =>
  exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/transfer`, {
    method: 'POST',
    headers: {
      'CF-Connecting-IP': newIp(),
      'Content-Type': 'application/json',
      Origin: ORIGIN,
      ...(token && { Cookie: `__Host-session=${token}` }),
    },
    body: JSON.stringify(body),
  })

// The members who hold the owner's role, anywhere in the company.
export const ownersOf = async (company: Company) =>
  (await allAccesses(company))
    .filter((access) => access.role_key === 'owner')
    .map((access) => access.member_id)

// The people the company's notices go to, by user.
export async function mainContactsOf(company: Company) {
  const { results } = await env.DB_GLOBAL.prepare(
    "SELECT user_id FROM core_company_contact WHERE tenant_id = ? AND topic = 'main' ORDER BY user_id",
  )
    .bind(company.id)
    .all<{ user_id: string }>()

  return results.map(({ user_id }) => user_id)
}
