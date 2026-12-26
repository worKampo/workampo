import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import { setLeaving } from '../../members/_shared/members.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { turnOff } from '../../members/list-members/list-members.test-support'
import { addMember, insertUnit, ownCompany, rootOf } from '../../units/units.test-support'
import {
  age,
  type Caller,
  emailFor,
  type Item,
  invitationRows,
  invitationsApi,
  inviteOne,
  itemFor,
  memberEmail,
} from '../_shared/invitations-api.test-support'

// Ticket #411: who may invite, where and with which role, and the emails that are not invited. All or nothing: a
// refused request leaves no invitation and no entry in the history.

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

const kept = async (caller: Caller) => ({
  invitations: await invitationRows(caller.company),
  entries: (await entriesOf(caller.company.id)).length,
})

type Problem = { status: number; code: string }

async function refused(caller: Caller, { items, ...problem }: Problem & { items: Item[] }) {
  const before = await kept(caller)
  await expectProblem(await invitationsApi(caller).create(items), problem)
  expect(await kept(caller)).toEqual(before)
}

const NOT_FOUND = { status: 404, code: 'companies.not_found' }
const NOT_HELD = { status: 403, code: 'companies.role_not_held' }
const INVALID = { status: 400, code: 'companies.invalid_request' }

describe('where and with which role one invites', () => {
  it('@id:companies-411-5 an administrator of Sede Norte invites there and inside, with the roles held there', async () => {
    const { asBeaToken, tree } = await world()

    for (const roleKey of ['admin', 'member', 'viewer'])
      for (const unit of [tree.sedeNorte, tree.almacenNorte]) {
        const invitation = await inviteOne(asBeaToken, itemFor(unit.id, { roleKey }))
        expect(invitation.accesses).toMatchObject([{ roleKey, unit: { id: unit.id } }])
      }
  })

  it('@id:companies-411-5 outside their branch the unit is a 404, and nobody of the request is invited', async () => {
    const { asBeaToken, company, tree } = await world()
    await inviteOne(asBeaToken, itemFor(tree.sedeNorte.id))

    for (const unitId of [company.id, tree.sedeSur.id, tree.almacenSur.id, tree.finanzas.id])
      await refused(asBeaToken, {
        items: [itemFor(tree.sedeNorte.id), itemFor(unitId)],
        ...NOT_FOUND,
      })
  })

  it('@id:companies-411-21 nobody invites as owner, not even the owner', async () => {
    const { asOwnerToken, asBeaToken, company, tree } = await world()
    await inviteOne(asOwnerToken, itemFor(company.id))

    await refused(asOwnerToken, {
      items: [itemFor(company.id, { roleKey: 'owner' })],
      ...NOT_HELD,
    })
    await refused(asBeaToken, {
      items: [itemFor(tree.sedeNorte.id), itemFor(tree.sedeNorte.id, { roleKey: 'owner' })],
      ...NOT_HELD,
    })
  })

  it('@id:companies-411-34 a unit turned off, of another company or unknown is a 404', async () => {
    const { asOwnerToken, company, tree } = await world()
    const other = await ownCompany('Contoso')
    const theirs = await insertUnit(other.company, {
      name: 'Sede Ajena',
      kind: 'Sede',
      parent: rootOf(other.company),
    })
    await inviteOne(asOwnerToken, itemFor(tree.sedeNorte.id))
    await turnOff(company, tree.finanzas.id)

    for (const unitId of [tree.finanzas.id, theirs.id, other.company.id, crypto.randomUUID()])
      await refused(asOwnerToken, { items: [itemFor(company.id), itemFor(unitId)], ...NOT_FOUND })
  })

  it('@id:companies-411-20 who administers no unit gets the 403, and invites nobody', async () => {
    const { asOwnerToken, asLuisToken, company, tree } = await world()
    await inviteOne(asOwnerToken, itemFor(company.id))

    await refused(asLuisToken, {
      items: [itemFor(tree.finanzas.id, { roleKey: 'viewer' })],
      status: 403,
      code: 'companies.forbidden',
    })
  })
})

describe('the emails that are not invited', () => {
  it('@id:companies-411-16 what is no email, or repeats another once normalised, is a 400 and invites nobody', async () => {
    const { asOwnerToken, company } = await world()
    await inviteOne(asOwnerToken, itemFor(company.id))
    const email = emailFor('repetida')
    const good = itemFor(company.id)
    const long = `${'a'.repeat(320)}@example.com`

    for (const bad of ['', '   ', 'ana', 'ana@', '@example.com', 'a b@example.com', 'ñandú', long])
      await refused(asOwnerToken, { items: [good, { ...good, email: bad }], ...INVALID })
    for (const twin of [email, email.toUpperCase(), `  ${email} `])
      await refused(asOwnerToken, {
        items: [
          { email, roleKey: 'member', unitId: company.id },
          { email: twin, roleKey: 'viewer', unitId: company.id },
        ],
        ...INVALID,
      })
  })

  it('@id:companies-411-2 someone already in the company is refused with their place, and nobody is invited', async () => {
    const { asOwnerToken, company, luis } = await world()
    const email = await memberEmail(company, luis)
    await inviteOne(asOwnerToken, itemFor(company.id))
    const before = await kept(asOwnerToken)

    const response = await invitationsApi(asOwnerToken).create([
      itemFor(company.id),
      { email: ` ${email.toUpperCase()} `, roleKey: 'member', unitId: company.id },
    ])

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({
      code: 'companies.already_member',
      errors: [{ pointer: '/items/1/email', code: 'companies.already_member' }],
    })
    expect(await kept(asOwnerToken)).toEqual(before)
  })

  it('@id:companies-411-13 someone still leaving the company is not invited yet', async () => {
    const { asOwnerToken, company, luis } = await world()
    const email = await memberEmail(company, luis)
    await inviteOne(asOwnerToken, itemFor(company.id))
    await setLeaving(company, luis.memberId)
    const before = await kept(asOwnerToken)

    const response = await invitationsApi(asOwnerToken).create([
      { email, roleKey: 'member', unitId: company.id },
    ])

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({
      code: 'companies.member_leaving',
      errors: [{ pointer: '/items/0/email', code: 'companies.member_leaving' }],
    })
    expect(await kept(asOwnerToken)).toEqual(before)
  })

  it('@id:companies-411-18 who has an invitation pending or expired is not invited again, and can be after cancelling it', async () => {
    const { asOwnerToken, company } = await world()
    const item = itemFor(company.id)
    const first = await inviteOne(asOwnerToken, item)
    const invited = { status: 409, code: 'companies.already_invited' }

    await refused(asOwnerToken, { items: [{ ...item, roleKey: 'viewer' }], ...invited })
    await age(company, { id: first.id, days: 8 })
    await refused(asOwnerToken, { items: [item], ...invited })

    expect((await invitationsApi(asOwnerToken).cancel(first.id)).status).toBe(204)
    const second = await inviteOne(asOwnerToken, item)
    expect(second.id).not.toBe(first.id)
  })

  it('@id:companies-411-36 someone in another branch is refused with the reason, and nothing else of them', async () => {
    const { asOwnerToken, asBeaToken, company, tree, luis } = await world()
    const eva = await addMember(company, {
      name: 'Eva',
      roles: [{ role: 'member', unitId: tree.sedeSur.id }],
    })
    const elsewhere = await inviteOne(asOwnerToken, itemFor(tree.finanzas.id))
    const member = await memberEmail(company, luis)
    const leaving = await memberEmail(company, eva)
    await setLeaving(company, eva.memberId)

    for (const [email, code] of [
      [member, 'companies.already_member'],
      [leaving, 'companies.member_leaving'],
      [elsewhere.email, 'companies.already_invited'],
    ] as const) {
      const response = await invitationsApi(asBeaToken).create([
        { email, roleKey: 'member', unitId: tree.sedeNorte.id },
      ])

      expect(response.status).toBe(409)
      const body = await response.json<{ errors: unknown }>()
      expect(body).toMatchObject({ code })
      expect(body.errors).toEqual([{ pointer: '/items/0/email', code }])
      const told = JSON.stringify(body)
      for (const secret of [email, 'Luis', 'Eva', 'Finanzas', 'Sede Sur', elsewhere.id])
        expect(told).not.toContain(secret)
    }
    await expectProblem(await invitationsApi(asBeaToken).read(elsewhere.id), NOT_FOUND)
  })

  it('@id:companies-411-2 every email refused comes with its place, and the code is that of the first', async () => {
    const { asOwnerToken, company, luis, marta } = await world()
    const member = await memberEmail(company, luis)
    const leaving = await memberEmail(company, marta)
    const invited = itemFor(company.id)
    await inviteOne(asOwnerToken, invited)
    await setLeaving(company, marta.memberId)
    const before = await kept(asOwnerToken)

    const response = await invitationsApi(asOwnerToken).create([
      itemFor(company.id),
      invited,
      { email: member, roleKey: 'member', unitId: company.id },
      { email: leaving, roleKey: 'member', unitId: company.id },
    ])

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({
      code: 'companies.already_invited',
      errors: [
        { pointer: '/items/1/email', code: 'companies.already_invited' },
        { pointer: '/items/2/email', code: 'companies.already_member' },
        { pointer: '/items/3/email', code: 'companies.member_leaving' },
      ],
    })
    expect(await kept(asOwnerToken)).toEqual(before)
  })

  it('@id:companies-411-22 who is invited by another company is invited here all the same', async () => {
    const { asOwnerToken, company } = await world()
    const other = await ownCompany('Contoso')
    const theirs = itemFor(other.company.id)
    await inviteOne({ token: other.owner.token, company: other.company }, theirs)

    const invitation = await inviteOne(asOwnerToken, { ...theirs, unitId: company.id })

    expect(invitation.email).toBe(theirs.email)
  })
})
