import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import {
  addMember,
  insertUnit,
  ownCompany,
  page,
  rootOf,
  seedNorthwind,
  unitsApi,
} from '../units.test-support'

// Ticket #827: the places a company may have.

const key = coreLimits['core.max-places'].key
const FULL = { status: 409, code: 'companies.places_limit' }

// A company with three places, one of them turned off, and `max` as its own limit.
async function northwind(max: number | null) {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const parent = rootOf(company)
  await insertUnit(company, { name: 'Sede Norte', kind: 'Sede', parent })
  await insertUnit(company, { name: 'Sede Sur', kind: 'Sede', parent })
  await insertUnit(company, { name: 'Sede Este', kind: 'Sede', parent, isActive: false })
  await changeLimitTo(max, { key, tenantId: company.id })

  return { owner, company, api: unitsApi(owner.token, company.slug) }
}

const placeIn = (company: { id: string }) => ({
  parentId: company.id,
  name: 'Sede Oeste',
  kind: 'Sede',
})
const usageOf = async (api: ReturnType<typeof unitsApi>) => (await api.readLimit()).json()

describe('the places a company may have', () => {
  it('@id:companies-827-5 at the limit none is created, those turned off counted and the company not', async () => {
    const { owner, company, api } = await northwind(3)
    expect(await usageOf(api)).toMatchObject({ used: 3, max: 3 })

    await expectProblem(await api.create(placeIn(company)), FULL)

    expect((await page(owner.token, company.slug)).counts.all).toBe(3)
  })

  it('@id:companies-827-5 a company with a limit of its own goes on, and another one does not', async () => {
    const roomy = await northwind(5)
    const other = await northwind(3)

    expect((await roomy.api.create(placeIn(roomy.company))).status).toBe(201)
    expect(await usageOf(roomy.api)).toMatchObject({ used: 4, max: 5 })
    await expectProblem(await other.api.create(placeIn(other.company)), FULL)
  })

  it('lowered under those there are, they all stay and can be changed', async () => {
    const { owner, company, api } = await northwind(1)
    const [, sede] = (await page(owner.token, company.slug)).items

    expect((await api.update(sede?.id ?? '', { name: 'Sede Centro' })).status).toBe(200)
    expect(await usageOf(api)).toMatchObject({ used: 3, max: 1 })
  })

  it('with no limit, another always fits', async () => {
    const { company, api } = await northwind(null)

    expect((await api.create(placeIn(company))).status).toBe(201)
    expect(await usageOf(api)).toMatchObject({ used: 4, max: null })
  })

  it('the same request again gives its place though it was the last one', async () => {
    const { company, api } = await northwind(4)
    const requestKey = crypto.randomUUID()
    const create = () => api.create(placeIn(company), requestKey)

    const answers = await Promise.all([create(), create()])
    const later = await create()

    expect([...answers, later].map(({ status }) => status)).toEqual([201, 201, 201])
    expect(await usageOf(api)).toMatchObject({ used: 4, max: 4 })
  })

  it('whoever creates in a branch reads the limit, and who creates nowhere does not', async () => {
    const { company } = await ownCompany('Northwind Logistics')
    const { sedeNorte } = await seedNorthwind(company)
    const admin = await addMember(company, { roles: [{ role: 'admin', unitId: sedeNorte.id }] })
    const member = await addMember(company, { roles: [{ role: 'member' }] })

    expect((await unitsApi(admin.token, company.slug).readLimit()).status).toBe(200)
    await expectProblem(await unitsApi(member.token, company.slug).readLimit(), {
      status: 403,
      code: 'companies.forbidden',
    })
  })
})
