import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import { type Company, ownCompany } from '../../units/units.test-support'
import {
  age,
  ago,
  DAY,
  type Invitation,
  invitationRows,
  invitationsApi,
  itemFor,
  setInvitation,
} from '../_shared/invitations-api.test-support'

// Ticket #411, E7: a company invites a number of people per window, set in the environment. It counts people, not
// requests, and those cancelled too.

async function limited(limit: number) {
  const { owner, company } = await ownCompany('Northwind Logistics')

  return { company, api: invitationsApi({ token: owner.token, company }, { limit }) }
}

const people = (company: Company, count: number) =>
  Array.from({ length: count }, (_, n) => itemFor(company.id, { name: `p${n}` }))

async function firstOf(response: Response) {
  expect(response.status).toBe(201)
  const [first] = (await response.json<{ items: Invitation[] }>()).items
  if (!first) throw new Error('the creation answered no invitation')

  return first
}

const TOO_MANY = { status: 429, code: 'companies.too_many_invitations' }

describe('the limit of invitations of a company', () => {
  it('@id:companies-411-4 with the renewals of the window spent, an invitation is still cancelled', async () => {
    const { company, api } = await limited(1)
    const { id } = await firstOf(await api.create(people(company, 1)))
    expect((await api.renew(id)).status).toBe(200)
    await setInvitation(company, { id, renewed_at: null })
    await expectProblem(await api.renew(id), { status: 429, code: 'api.too_many_changes' })

    expect((await api.cancel(id)).status).toBe(204)
  })

  it('@id:companies-411-7 a request that goes over it invites nobody and leaves no entry', async () => {
    const { company, api } = await limited(3)
    expect((await api.create(people(company, 2))).status).toBe(201)
    const entries = (await entriesOf(company.id)).length

    await expectProblem(await api.create(people(company, 2)), TOO_MANY)

    expect(await invitationRows(company)).toHaveLength(2)
    expect(await entriesOf(company.id)).toHaveLength(entries)
    expect((await api.create(people(company, 1))).status).toBe(201)
    await expectProblem(await api.create(people(company, 1)), TOO_MANY)
  })

  it('@id:companies-411-7 two requests at once do not go over it together', async () => {
    for (let round = 0; round < 3; round++) {
      const { company, api } = await limited(3)

      const answers = await Promise.all([
        api.create(people(company, 2)),
        api.create(people(company, 2)),
      ])

      expect(answers.map((answer) => answer.status).sort()).toEqual([201, 429])
      expect(await invitationRows(company)).toHaveLength(2)
    }
  })

  it('@id:companies-411-37 the requests refused for who they name have a limit too, apart from the others', async () => {
    const { company, api } = await limited(2)
    const item = itemFor(company.id)
    const first = await firstOf(await api.create([item]))
    const again = { status: 409, code: 'companies.already_invited' }
    await expectProblem(await api.create([item]), again)
    await expectProblem(await api.create([item]), again)

    await expectProblem(await api.create([item]), { status: 429, code: 'api.too_many_changes' })

    expect((await api.create(people(company, 1))).status).toBe(201)
    expect((await api.renew(first.id)).status).toBe(200)
  })

  it('@id:companies-411-7 over it, the answer is the same whether or not someone is already invited', async () => {
    const { company, api } = await limited(2)
    const item = itemFor(company.id)
    expect((await api.create([item])).status).toBe(201)

    const known = await api.create([item, ...people(company, 1)])
    const unknown = await api.create(people(company, 2))

    await expectProblem(known, TOO_MANY)
    await expectProblem(unknown, TOO_MANY)
  })

  it('@id:companies-411-7 the cancelled ones count', async () => {
    const { company, api } = await limited(2)
    const first = await firstOf(await api.create(people(company, 2)))
    expect((await api.cancel(first.id)).status).toBe(204)

    await expectProblem(await api.create(people(company, 1)), TOO_MANY)
  })

  it('@id:companies-411-7 those invited before the window no longer count', async () => {
    const { company, api } = await limited(2)
    expect((await api.create(people(company, 2))).status).toBe(201)
    await expectProblem(await api.create(people(company, 1)), TOO_MANY)

    for (const { id } of await invitationRows(company))
      await setInvitation(company, { id, created_at: ago(2 * DAY) })

    expect((await api.create(people(company, 2))).status).toBe(201)
  })

  it('@id:companies-411-7 renewing is no new invitation', async () => {
    const { company, api } = await limited(1)
    const first = await firstOf(await api.create(people(company, 1)))
    await age(company, { id: first.id, days: 8 })

    expect((await api.renew(first.id)).status).toBe(200)
  })

  it('@id:companies-411-7 each company has its own', async () => {
    const full = await limited(1)
    const other = await limited(1)
    expect((await full.api.create(people(full.company, 1))).status).toBe(201)
    await expectProblem(await full.api.create(people(full.company, 1)), TOO_MANY)

    expect((await other.api.create(people(other.company, 1))).status).toBe(201)
  })
})
