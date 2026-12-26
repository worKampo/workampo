import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { ownCompany } from '../../units/units.test-support'
import {
  accept,
  addAccess,
  age,
  ago,
  type Caller,
  DAY,
  HOUR,
  type Invitation,
  invitationsApi,
  inviteOne,
  itemFor,
  readInvitation,
  rowOfInvitation,
  setInvitation,
  tokenOf,
} from '../_shared/invitations-api.test-support'

// Ticket #411, E3, E8 and E10: POST /api/t/:slug/invitations/:id/renew.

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
const RECENTLY = { status: 409, code: 'companies.invitation_renewed_recently' }

async function renewed(caller: Caller, id: string) {
  const response = await invitationsApi(caller).renew(id)
  expect(response.status).toBe(200)

  return response.json<Invitation>()
}

const offBySevenDays = ({ expiresAt }: Invitation) =>
  Math.abs(Date.parse(expiresAt) - Date.now() - 7 * DAY)

describe('renewing an invitation', () => {
  it('@id:companies-411-3 gives a new link with seven more days, and the old token is gone', async () => {
    const { asOwnerToken, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))
    await setInvitation(company, { id: invitation.id, expires_at: ago(-DAY) })

    const after = await renewed(asOwnerToken, invitation.id)

    expect(after).toMatchObject({
      id: invitation.id,
      email: invitation.email,
      accesses: invitation.accesses,
    })
    expect(tokenOf(after)).not.toBe(tokenOf(invitation))
    expect(offBySevenDays(after)).toBeLessThan(60_000)
    expect((await rowOfInvitation(company, invitation.id)).token).not.toBe(tokenOf(invitation))
    expect(await readInvitation(asOwnerToken, invitation.id)).toEqual(after)
  })

  it('@id:companies-411-8 an expired one gets a link again, for seven days', async () => {
    const { asOwnerToken, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))
    await age(company, { id: invitation.id, days: 8 })

    const after = await renewed(asOwnerToken, invitation.id)

    expect(tokenOf(after)).not.toBe(tokenOf(invitation))
    expect(offBySevenDays(after)).toBeLessThan(60_000)
  })

  it('@id:companies-411-10 renewed a moment ago, it is refused and nothing changes; after the wait, it is renewed', async () => {
    const { asOwnerToken, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))
    const first = await renewed(asOwnerToken, invitation.id)
    const row = await rowOfInvitation(company, invitation.id)
    const entries = (await entriesOf(company.id)).length

    const response = await invitationsApi(asOwnerToken).renew(invitation.id)

    expect(response.status).toBe(RECENTLY.status)
    const body = await response.text()
    expect(JSON.parse(body)).toMatchObject({ code: RECENTLY.code })
    expect(body).not.toContain(tokenOf(first))
    expect(await rowOfInvitation(company, invitation.id)).toEqual(row)
    expect(await entriesOf(company.id)).toHaveLength(entries)

    await setInvitation(company, { id: invitation.id, renewed_at: ago(2 * HOUR) })
    expect(tokenOf(await renewed(asOwnerToken, invitation.id))).not.toBe(tokenOf(first))
  })

  it('@id:companies-411-27 two renewals at once make one', async () => {
    const { asOwnerToken, company } = await world()

    for (const name of ['uno', 'dos', 'tres']) {
      const invitation = await inviteOne(asOwnerToken, itemFor(company.id, { name }))

      const answers = await Promise.all([
        invitationsApi(asOwnerToken).renew(invitation.id),
        invitationsApi(asOwnerToken).renew(invitation.id),
      ])

      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
      const done = answers.find((answer) => answer.status === 200)
      const link = (await done?.json<Invitation>())?.link ?? null
      expect((await readInvitation(asOwnerToken, invitation.id)).link).toBe(link)
    }
    const renewals = (await entriesOf(company.id)).filter(
      (entry) => entry.action === 'core.members.invitation_renewed',
    )
    expect(renewals).toHaveLength(3)
  })

  it('@id:companies-411-9 among those marked, only an invitation is renewed: a person has nothing to renew', async () => {
    const { asOwnerToken, company, luis } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))

    expect((await renewed(asOwnerToken, invitation.id)).link).not.toBe(invitation.link)
    for (const id of [luis.userId, luis.memberId])
      await expectProblem(await invitationsApi(asOwnerToken).renew(id), NOT_FOUND)
  })

  it('@id:companies-411-28 cancelled, accepted, of another company or unknown is a 404', async () => {
    const { asOwnerToken, company, luis } = await world()
    const cancelled = await inviteOne(asOwnerToken, itemFor(company.id))
    const accepted = await inviteOne(asOwnerToken, itemFor(company.id, { name: 'eva' }))
    const other = await ownCompany('Contoso')
    const theirCaller = { token: other.owner.token, company: other.company }
    const theirs = await inviteOne(theirCaller, itemFor(other.company.id))
    const theirRow = await rowOfInvitation(other.company, theirs.id)
    expect((await invitationsApi(asOwnerToken).cancel(cancelled.id)).status).toBe(204)
    await accept(company, { id: accepted.id, userId: luis.userId })

    for (const id of [cancelled.id, accepted.id, theirs.id, crypto.randomUUID()])
      await expectProblem(await invitationsApi(asOwnerToken).renew(id), NOT_FOUND)
    expect(await rowOfInvitation(other.company, theirs.id)).toEqual(theirRow)
    expect((await rowOfInvitation(company, cancelled.id)).token).toBeNull()
  })

  it('@id:companies-411-26 an administrator of a branch renews only what has every access inside it', async () => {
    const { asOwnerToken, asBeaToken, company, tree } = await world()
    const inside = await inviteOne(asOwnerToken, itemFor(tree.almacenNorte.id))
    const outside = await inviteOne(asOwnerToken, itemFor(tree.sedeSur.id, { name: 'eva' }))
    const both = await inviteOne(asOwnerToken, itemFor(tree.sedeNorte.id, { name: 'ivo' }))
    await addAccess(company, { id: both.id, roleKey: 'member', unitId: tree.finanzas.id })

    expect(tokenOf(await renewed(asBeaToken, inside.id))).not.toBe(tokenOf(inside))
    for (const { id } of [outside, both]) {
      const row = await rowOfInvitation(company, id)
      await expectProblem(await invitationsApi(asBeaToken).renew(id), NOT_FOUND)
      expect(await rowOfInvitation(company, id)).toEqual(row)
    }
  })

  it('@id:companies-411-20 who administers no unit gets the 403', async () => {
    const { asOwnerToken, asLuisToken, company, tree } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(tree.finanzas.id))
    const row = await rowOfInvitation(company, invitation.id)

    await expectProblem(await invitationsApi(asLuisToken).renew(invitation.id), {
      status: 403,
      code: 'companies.forbidden',
    })
    expect(await rowOfInvitation(company, invitation.id)).toEqual(row)
  })
})
