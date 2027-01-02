import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { bo, staffInside } from '../../staff.test-support'
import { addCompany, addUser } from '../_shared/all-users/all-users.test-support'

// Ticket #342: the record of an account in the backoffice, from DB_GLOBAL alone.

describe('the record of an account', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:access-342-2 the %s sees its data and its companies by name, each with its role',
    async (role) => {
      const sol = await addCompany('Sol Bakery', `S${crypto.randomUUID()}`)
      const abaco = await addCompany('Ábaco')
      const left = await addCompany('Antigua')
      const { id, email } = await addUser({
        name: 'Lucía',
        language: 'ca',
        companies: [
          { company: sol, role: 'owner' },
          { company: abaco, role: null, status: 'suspended' },
          { company: left, status: 'leaving' },
        ],
      })
      const { cookie } = await staffInside(role)

      const response = await bo(`/users/${id}`, { cookie })

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        id,
        altKey: null,
        name: 'Lucía',
        email,
        language: 'ca',
        createdAt: '2026-10-28T10:00:00.000Z',
        companies: [
          { id: abaco, altKey: null, name: 'Ábaco', roleKey: null, isSuspended: true },
          {
            id: sol,
            altKey: expect.any(String),
            name: 'Sol Bakery',
            roleKey: 'owner',
            isSuspended: false,
          },
        ],
      })
    },
  )

  it('is the same by its code, and its email finds nothing', async () => {
    const altKey = `U${crypto.randomUUID()}`
    const { id, email } = await addUser({ name: 'Ana', altKey })
    const { cookie } = await staffInside('support')

    const byCode = await (await bo(`/users/${altKey}`, { cookie })).json<{ id: string }>()

    expect(byCode.id).toBe(id)
    for (const unknown of [encodeURIComponent(email), crypto.randomUUID()])
      await expectProblem(await bo(`/users/${unknown}`, { cookie }), {
        status: 404,
        code: 'api.not_found',
      })
  })
})
