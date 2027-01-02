import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { bo, staffInside } from '../../../access/staff/staff.test-support'
import { setLeaving } from '../../members/_shared/members.test-support'
import { addMember, ownCompany } from '../../units/units.test-support'

// Ticket #336: the record of a company in the backoffice, read from that company's shard.

type Record = {
  id: string
  altKey: string
  name: string
  slug: string
  state: string
  language: string
  owner: { email: string } | null
  people: { name: string; email: string; roleKey: string | null; isSuspended: boolean }[]
}

const suspend = (memberId: string) =>
  env.DB_SHARD_1.prepare("UPDATE core_member SET status = 'suspended' WHERE id = ?")
    .bind(memberId)
    .run()

describe('the record of a company', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:companies-336-3 the %s sees its data, its owner and its people, and nobody of another',
    async (role) => {
      const { company } = await ownCompany('Northwind Logistics')
      await addMember(company, { name: 'Bea', roles: [{ role: 'admin' }] })
      await suspend(
        (await addMember(company, { name: 'Zoe', roles: [{ role: 'viewer' }] })).memberId,
      )
      await setLeaving(company, (await addMember(company, { name: 'Ido', roles: [] })).memberId)
      const other = await ownCompany('Talleres')
      await addMember(other.company, { name: 'Otra', roles: [{ role: 'member' }] })
      const { cookie } = await staffInside(role)

      const response = await bo(`/companies/${company.id}`, { cookie })

      expect(response.status).toBe(200)
      const record = await response.json<Record>()
      expect(record).toMatchObject({
        id: company.id,
        name: 'Northwind Logistics',
        slug: company.slug,
        state: 'active',
        language: expect.any(String),
      })
      expect(record).not.toHaveProperty('shardId')
      expect(record.people).toHaveLength(3)
      const owner = record.people.find(({ roleKey }) => roleKey === 'owner')
      expect(record.owner?.email).toBe(owner?.email)
      expect(record.people.filter((person) => person !== owner)).toMatchObject([
        { name: 'Bea', roleKey: 'admin', isSuspended: false },
        { name: 'Zoe', roleKey: 'viewer', isSuspended: true },
      ])
    },
  )

  it('is the same by its code, and its address finds nothing', async () => {
    const { company } = await ownCompany('Northwind Logistics')
    const { cookie } = await staffInside('support')
    const { altKey } = await (await bo(`/companies/${company.id}`, { cookie })).json<Record>()

    const byCode = await (await bo(`/companies/${altKey}`, { cookie })).json<Record>()

    expect(byCode.id).toBe(company.id)
    for (const unknown of [company.slug, crypto.randomUUID()])
      await expectProblem(await bo(`/companies/${unknown}`, { cookie }), {
        status: 404,
        code: 'companies.not_found',
      })
  })
})
