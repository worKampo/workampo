import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { ownCompany } from '../../units/units.test-support'
import {
  accept,
  addAccess,
  age,
  invitationsApi,
  inviteOne,
  itemFor,
  readInvitation,
} from '../_shared/invitations-api.test-support'

// Ticket #411: GET /api/t/:slug/invitations/:id, what the record of an invitation says to each caller.

async function world() {
  const northwind = await northwindWithPeople()
  const { owner, company, bea, rosa, luis } = northwind

  return {
    ...northwind,
    asOwnerToken: { token: owner.token, company },
    asBeaToken: { token: bea.token, company },
    asRosaToken: { token: rosa.token, company },
    asLuisToken: { token: luis.token, company },
  }
}

const NOT_FOUND = { status: 404, code: 'companies.not_found' }

describe('the record of an invitation', () => {
  it('@id:companies-411-35 says what the creation answered, link included', async () => {
    const { asOwnerToken, tree } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(tree.sedeNorte.id))

    expect(await readInvitation(asOwnerToken, invitation.id)).toEqual(invitation)
  })

  it('@id:companies-411-35 its code finds it too, however it is typed, only in its company', async () => {
    const { asOwnerToken, tree } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(tree.sedeNorte.id))
    const other = await ownCompany('Contoso')
    const asOther = { token: other.owner.token, company: other.company }

    expect(invitation.altKey).toMatch(/^[A-Z]{3}-[0-9]{4}$/)
    expect(await readInvitation(asOwnerToken, invitation.altKey)).toEqual(invitation)
    expect(await readInvitation(asOwnerToken, invitation.altKey.toLowerCase())).toEqual(invitation)
    await expectProblem(await invitationsApi(asOther).read(invitation.altKey), NOT_FOUND)
  })

  it('@id:companies-411-8 an expired one is still there, with no link', async () => {
    const { asOwnerToken, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))
    await age(company, { id: invitation.id, days: 8 })

    expect(await readInvitation(asOwnerToken, invitation.id)).toMatchObject({
      id: invitation.id,
      email: invitation.email,
      link: null,
    })
  })

  it('@id:companies-411-22 cancelled, accepted, of another company or unknown: the 404 of nobody', async () => {
    const { asOwnerToken, company, luis } = await world()
    const cancelled = await inviteOne(asOwnerToken, itemFor(company.id))
    const accepted = await inviteOne(asOwnerToken, itemFor(company.id, { name: 'eva' }))
    const other = await ownCompany('Contoso')
    const theirs = await inviteOne(
      { token: other.owner.token, company: other.company },
      itemFor(other.company.id),
    )
    expect((await invitationsApi(asOwnerToken).cancel(cancelled.id)).status).toBe(204)
    await accept(company, { id: accepted.id, userId: luis.userId })

    const gone = [cancelled, accepted, theirs].flatMap(({ id, altKey }) => [id, altKey])
    for (const id of [...gone, crypto.randomUUID(), 'ZZZ-9999'])
      await expectProblem(await invitationsApi(asOwnerToken).read(id), NOT_FOUND)
  })

  it('@id:companies-411-24 with no access in the branch it is a 404; with some, only those come', async () => {
    const { asOwnerToken, asBeaToken, company, tree } = await world()
    const outside = await inviteOne(asOwnerToken, itemFor(tree.sedeSur.id))
    const both = await inviteOne(asOwnerToken, itemFor(tree.sedeNorte.id, { name: 'eva' }))
    await addAccess(company, { id: both.id, roleKey: 'admin', unitId: tree.finanzas.id })

    for (const id of [outside.id, outside.altKey])
      await expectProblem(await invitationsApi(asBeaToken).read(id), NOT_FOUND)
    const response = await invitationsApi(asBeaToken).read(both.id)
    expect(response.status).toBe(200)
    const body = await response.text()
    expect(JSON.parse(body).accesses).toEqual([
      { roleKey: 'member', unit: { id: tree.sedeNorte.id, name: 'Sede Norte', isRoot: false } },
    ])
    expect(body).not.toContain('Finanzas')
    expect((await readInvitation(asOwnerToken, both.id)).accesses).toHaveLength(2)
  })

  it('@id:companies-411-25 who invited is not said to who does not see that person', async () => {
    const { asRosaToken, asBeaToken, asOwnerToken, tree, rosa, bea } = await world()
    const fromAbove = await inviteOne(asRosaToken, itemFor(tree.sedeNorte.id))
    const own = await inviteOne(asBeaToken, itemFor(tree.sedeNorte.id, { name: 'eva' }))

    expect((await readInvitation(asBeaToken, fromAbove.id)).invitedBy).toBeNull()
    expect((await readInvitation(asBeaToken, own.id)).invitedBy).toEqual({
      userId: bea.userId,
      name: 'Bea',
    })
    expect((await readInvitation(asOwnerToken, fromAbove.id)).invitedBy).toEqual({
      userId: rosa.userId,
      name: 'Rosa',
    })
  })

  it('@id:companies-411-20 who administers no unit gets the 403', async () => {
    const { asOwnerToken, asLuisToken, tree } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(tree.finanzas.id))

    await expectProblem(await invitationsApi(asLuisToken).read(invitation.id), {
      status: 403,
      code: 'companies.forbidden',
    })
  })
})
