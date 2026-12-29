import { exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession, ORIGIN } from '../../creation/create-company/create-company.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import type { Company } from '../../units/units.test-support'

// Ticket #408: `GET /api/t/:slug/roles`, what each role can do, as a browser asks for it.

const askRoles = ({ token, company }: { token: string; company: Company }) =>
  exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/roles`, {
    headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${token}` },
  })

const row = (action: string, admin: string) => ({
  action,
  reach: { owner: 'full', admin, member: 'none', viewer: 'none' },
})

// The approved matrix, with the permissions the migrations store.
const MATRIX = {
  items: [
    row('core.members.view', 'unit_and_inside'),
    row('core.members.invite', 'unit_and_inside'),
    row('core.members.remove', 'unit_and_inside'),
    row('core.units.manage', 'inside_only'),
    row('core.company.edit', 'company'),
    row('core.history.view', 'company'),
    row('core.company.transfer', 'none'),
    row('core.company.delete', 'none'),
  ],
}

describe('GET /api/t/:slug/roles', () => {
  it('@id:companies-408-2 says the same to everyone of the company, also to a viewer of one unit', async () => {
    const { company, owner, bea, luis } = await northwindWithPeople()

    for (const { token } of [owner, bea, luis]) {
      const response = await askRoles({ token, company })

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual(MATRIX)
    }
  })

  it('is the 404 of a company that is not theirs for anyone else', async () => {
    const { company } = await northwindWithPeople()
    const { token } = await newSession()

    expect((await askRoles({ token, company })).status).toBe(404)
  })
})
