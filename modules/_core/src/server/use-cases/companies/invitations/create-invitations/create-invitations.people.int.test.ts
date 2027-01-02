import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import { entriesOf } from '../../history/history.test-support'
import { setMember } from '../../members/list-members/list-members.test-support'
import { addMember, type Company, ownCompany } from '../../units/units.test-support'
import {
  age,
  type Invitation,
  invitationsApi,
  itemFor,
} from '../_shared/invitations-api.test-support'

// Ticket #827: the people a company may have, its open invitations counted.

const key = coreLimits['core.max-people'].key
const FULL = { status: 409, code: 'companies.people_limit' }

// Northwind with its owner and `others` more, and a limit of its own.
async function northwind({ max, others = 0 }: { max: number | null; others?: number }) {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const people = []
  for (let n = 0; n < others; n++)
    people.push(await addMember(company, { roles: [{ role: 'member' }] }))
  await changeLimitTo(max, { key, tenantId: company.id })

  return { company, people, api: invitationsApi({ token: owner.token, company }) }
}

type Api = ReturnType<typeof invitationsApi>

const some = (company: Company, count: number) =>
  Array.from({ length: count }, (_, n) => itemFor(company.id, { name: `p${n}` }))

const usageOf = async (api: Api) =>
  (await (await api.readLimit()).json<{ people: { used: number; max: number | null } }>()).people

async function invited(api: Api, company: Company) {
  const response = await api.create(some(company, 1))
  expect(response.status).toBe(201)
  const [first] = (await response.json<{ items: Invitation[] }>()).items
  if (!first) throw new Error('the creation answered no invitation')

  return first
}

describe('the people a company may have', () => {
  it('@id:companies-827-1 those inside and the open invitations count, and at the limit nobody is invited', async () => {
    const { company, api } = await northwind({ max: 3, others: 1 })
    await invited(api, company)
    expect(await usageOf(api)).toMatchObject({ used: 3, max: 3 })
    const entries = (await entriesOf(company.id)).length

    await expectProblem(await api.create(some(company, 1)), FULL)

    expect(await entriesOf(company.id)).toHaveLength(entries)
  })

  it('@id:companies-827-2 cancelling an invitation makes room', async () => {
    const { company, api } = await northwind({ max: 2 })
    const { id } = await invited(api, company)
    await expectProblem(await api.create(some(company, 1)), FULL)

    expect((await api.cancel(id)).status).toBe(204)

    await invited(api, company)
  })

  it('@id:companies-827-3 if not everyone fits, nobody is invited, and it says how many do', async () => {
    const { company, api } = await northwind({ max: 2 })

    const response = await api.create(some(company, 2))

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: FULL.code, left: '1' })
    expect(await usageOf(api)).toMatchObject({ used: 1, max: 2 })
  })

  it('several requests at once: only those that fit whole, and the others say how many do', async () => {
    const { company, api } = await northwind({ max: 6 })
    const entries = (await entriesOf(company.id)).length
    const group = (name: string) =>
      Array.from({ length: 3 }, (_, n) => itemFor(company.id, { name: `${name}${n}` }))

    const answers = await Promise.all(['a', 'b', 'c'].map((name) => api.create(group(name))))

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409])
    for (const refused of answers.filter(({ status }) => status === 409))
      expect(await refused.json()).toMatchObject({ code: FULL.code, left: '2' })
    expect(await usageOf(api)).toMatchObject({ used: 4, max: 6 })
    expect(await entriesOf(company.id)).toHaveLength(entries + 3)
  })

  it('who is leaving no longer counts', async () => {
    const { company, people, api } = await northwind({ max: 2, others: 1 })
    await setMember(company, { memberId: people[0]?.memberId ?? '', status: 'leaving' })

    await invited(api, company)
  })

  it('an expired invitation does not count, and renewing it takes a place again', async () => {
    const { company, api } = await northwind({ max: 2 })
    const expired = await invited(api, company)
    await age(company, { id: expired.id, days: 8 })
    const open = await invited(api, company)

    await expectProblem(await api.renew(expired.id), FULL)
    // One still open has its place already.
    expect((await api.renew(open.id)).status).toBe(200)

    expect((await api.cancel(open.id)).status).toBe(204)
    expect((await api.renew(expired.id)).status).toBe(200)
  })

  it('several expired renewed at once: only those that fit, and the others say why', async () => {
    const { company, api } = await northwind({ max: 3 })
    const expired: string[] = []
    for (let n = 0; n < 4; n++) {
      const { id } = await invited(api, company)
      await age(company, { id, days: 8 })
      expired.push(id)
    }
    const entries = (await entriesOf(company.id)).length

    const answers = await Promise.all(expired.map((id) => api.renew(id)))

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 200, 409, 409])
    for (const refused of answers.filter(({ status }) => status === 409))
      await expectProblem(refused, FULL)
    expect(await usageOf(api)).toMatchObject({ used: 3, max: 3 })
    expect(await entriesOf(company.id)).toHaveLength(entries + 2)
  })

  it('lowered under those there are, they all stay and nobody is added', async () => {
    const { company, api } = await northwind({ max: 1, others: 2 })

    await expectProblem(await api.create(some(company, 1)), FULL)

    expect(await usageOf(api)).toMatchObject({ used: 3, max: 1 })
  })

  it('with no limit, everyone fits', async () => {
    const { company, api } = await northwind({ max: null })

    expect((await api.create(some(company, 30))).status).toBe(201)
    expect(await usageOf(api)).toMatchObject({ used: 31, max: null })
  })

  it('@id:companies-411-33 the same request again gives its invitations though they filled the company', async () => {
    const { company, api } = await northwind({ max: 2 })
    const items = some(company, 1)
    const requestKey = crypto.randomUUID()

    const answers = await Promise.all([
      api.create(items, requestKey),
      api.create(items, requestKey),
    ])
    const later = await api.create(items, requestKey)

    expect([...answers, later].map(({ status }) => status)).toEqual([201, 201, 201])
    expect(await usageOf(api)).toMatchObject({ used: 2, max: 2 })
  })
})
