import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { ownCompany } from '../../units/units.test-support'
import {
  accept,
  addAccess,
  age,
  invitationsApi,
  inviteOne,
  itemFor,
  rowOfInvitation,
} from '../_shared/invitations-api.test-support'

// Ticket #411, E4: POST /api/t/:slug/invitations/:id/cancel.

async function world() {
  const northwind = await northwindWithPeople()
  const { owner, company, bea, luis } = northwind

  return {
    ...northwind,
    asOwnerToken: { token: owner.token, company },
    asBeaToken: { token: bea.token, company },
    asLuisToken: { token: luis.token, company },
  }
}

const NOT_FOUND = { status: 404, code: 'companies.not_found' }

describe('cancelling an invitation', () => {
  it('@id:companies-411-4 it is gone and the row stays, without its token', async () => {
    const { asOwnerToken, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))

    const response = await invitationsApi(asOwnerToken).cancel(invitation.id)

    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
    expect(await rowOfInvitation(company, invitation.id)).toMatchObject({
      status: 'cancelled',
      token: null,
      email: invitation.email,
    })
    await expectProblem(await invitationsApi(asOwnerToken).read(invitation.id), NOT_FOUND)
  })

  it('@id:companies-411-4 an expired one is cancelled too', async () => {
    const { asOwnerToken, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))
    await age(company, { id: invitation.id, days: 8 })

    expect((await invitationsApi(asOwnerToken).cancel(invitation.id)).status).toBe(204)
  })

  it('@id:companies-411-28 cancelled, accepted, of another company or unknown is a 404 with no entry', async () => {
    const { asOwnerToken, company, luis } = await world()
    const cancelled = await inviteOne(asOwnerToken, itemFor(company.id))
    const accepted = await inviteOne(asOwnerToken, itemFor(company.id, { name: 'eva' }))
    const other = await ownCompany('Contoso')
    const theirCaller = { token: other.owner.token, company: other.company }
    const theirs = await inviteOne(theirCaller, itemFor(other.company.id))
    const theirRow = await rowOfInvitation(other.company, theirs.id)
    expect((await invitationsApi(asOwnerToken).cancel(cancelled.id)).status).toBe(204)
    await accept(company, { id: accepted.id, userId: luis.userId })
    const entries = (await entriesOf(company.id)).length

    for (const id of [cancelled.id, accepted.id, theirs.id, crypto.randomUUID()])
      await expectProblem(await invitationsApi(asOwnerToken).cancel(id), NOT_FOUND)
    expect(await entriesOf(company.id)).toHaveLength(entries)
    expect(await rowOfInvitation(other.company, theirs.id)).toEqual(theirRow)
    expect((await rowOfInvitation(company, accepted.id)).status).toBe('accepted')
  })

  it('@id:companies-411-26 an administrator of a branch cancels only what has every access inside it', async () => {
    const { asOwnerToken, asBeaToken, company, tree } = await world()
    const inside = await inviteOne(asOwnerToken, itemFor(tree.almacenNorte.id))
    const outside = await inviteOne(asOwnerToken, itemFor(tree.sedeSur.id, { name: 'eva' }))
    const both = await inviteOne(asOwnerToken, itemFor(tree.sedeNorte.id, { name: 'ivo' }))
    await addAccess(company, { id: both.id, roleKey: 'member', unitId: tree.finanzas.id })

    expect((await invitationsApi(asBeaToken).cancel(inside.id)).status).toBe(204)
    for (const { id } of [outside, both]) {
      await expectProblem(await invitationsApi(asBeaToken).cancel(id), NOT_FOUND)
      expect(await rowOfInvitation(company, id)).toMatchObject({ status: 'pending' })
    }
  })

  it('@id:companies-411-20 who administers no unit gets the 403', async () => {
    const { asOwnerToken, asLuisToken, company, tree } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(tree.finanzas.id))

    await expectProblem(await invitationsApi(asLuisToken).cancel(invitation.id), {
      status: 403,
      code: 'companies.forbidden',
    })
    expect(await rowOfInvitation(company, invitation.id)).toMatchObject({ status: 'pending' })
  })
})
