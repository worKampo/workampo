import { exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import {
  accept,
  age,
  invitationsApi,
  inviteOne,
  itemFor,
} from '../../invitations/_shared/invitations-api.test-support'
import { addMember, type Company } from '../../units/units.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { turnOff } from '../list-members/list-members.test-support'

// Ticket #414: what the record of a person says so that they can be removed from the company, or why not from here.

type Caller = { token: string; company: Company }

const summaryText = async ({ token, company }: Caller, { userId }: { userId: string }) => {
  const response = await exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/people/${userId}`, {
    headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${token}`, Origin: ORIGIN },
  })
  expect(response.status).toBe(200)

  return response.text()
}

const summary = async (caller: Caller, person: { userId: string }) =>
  JSON.parse(await summaryText(caller, person)) as {
    hasAccessOutside: boolean
    pendingInvitations: number
  }

describe('the accesses outside the branch of who asks', () => {
  it('@id:companies-414-7 it says only that there are some: not how many, where nor with which role', async () => {
    const { company, tree, bea } = await northwindWithPeople()
    const asBea = { token: bea.token, company }
    const here = { role: 'member' as const, unitId: tree.sedeNorte.id }
    const one = await addMember(company, {
      name: 'Eva',
      roles: [here, { role: 'viewer', unitId: tree.sedeSur.id }],
    })
    const two = await addMember(company, {
      name: 'Eva',
      roles: [
        here,
        { role: 'admin', unitId: tree.finanzas.id },
        { role: 'member', unitId: tree.sedeSur.id },
      ],
    })

    const [first, second] = [await summary(asBea, one), await summary(asBea, two)]

    expect(first.hasAccessOutside).toBe(true)
    const own = { userId: '', email: '', joinedAt: '' }
    expect({ ...second, ...own }).toEqual({ ...first, ...own })
    const text = await summaryText(asBea, two)
    for (const hidden of ['Finanzas', 'Sede Sur', tree.finanzas.id, tree.sedeSur.id, 'admin'])
      expect(text).not.toContain(hidden)
  })

  it('there are none for who has theirs inside it, nor for who sees the whole company', async () => {
    const { company, tree, owner, bea, marta } = await northwindWithPeople()
    const inside = await addMember(company, {
      roles: [
        { role: 'member', unitId: tree.sedeNorte.id },
        { role: 'member', unitId: tree.almacenNorte.id },
      ],
    })

    expect(await summary({ token: bea.token, company }, inside)).toMatchObject({
      hasAccessOutside: false,
    })
    expect(await summary({ token: owner.token, company }, marta)).toMatchObject({
      hasAccessOutside: false,
    })
  })

  // The server refuses to remove them (checkMemberRemoval), so the record must not offer it.
  it('one in a unit turned off counts too', async () => {
    const { company, tree, bea, marta } = await northwindWithPeople()
    await turnOff(company, tree.sedeSur.id)

    expect(await summary({ token: bea.token, company }, marta)).toMatchObject({
      hasAccessOutside: true,
    })
  })
})

describe('the invitations a person sent', () => {
  it('@id:companies-414-10 counts those still open: not one expired, cancelled, accepted or sent by another', async () => {
    const { company, tree, owner, rosa, luis } = await northwindWithPeople()
    const asOwner = { token: owner.token, company }
    const asRosa = { token: rosa.token, company }
    const item = () => itemFor(tree.sedeNorte.id)
    await inviteOne(asRosa, item())
    await age(company, { id: (await inviteOne(asRosa, item())).id, days: 8 })
    await invitationsApi(asRosa).cancel((await inviteOne(asRosa, item())).id)
    await accept(company, { id: (await inviteOne(asRosa, item())).id, userId: luis.userId })
    await inviteOne(asOwner, item())

    expect((await summary(asOwner, rosa)).pendingInvitations).toBe(1)
    expect((await summary(asOwner, luis)).pendingInvitations).toBe(0)
  })

  it('@id:companies-414-10 counts only those the one who asks sees', async () => {
    const { company, tree, owner, bea } = await northwindWithPeople()
    const marc = await addMember(company, {
      name: 'Marc',
      roles: [
        { role: 'admin', unitId: tree.sedeNorte.id },
        { role: 'admin', unitId: tree.finanzas.id },
      ],
    })
    const asMarc = { token: marc.token, company }
    await inviteOne(asMarc, itemFor(tree.almacenNorte.id))
    await inviteOne(asMarc, itemFor(tree.finanzas.id))

    expect((await summary({ token: bea.token, company }, marc)).pendingInvitations).toBe(1)
    expect((await summary({ token: owner.token, company }, marc)).pendingInvitations).toBe(2)
  })
})
