import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import {
  accept,
  ago,
  type Caller,
  DAY,
  invitationsApi,
  inviteOne,
  itemFor,
  setInvitation,
} from '../../invitations/_shared/invitations-api.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { setMember } from '../list-members/list-members.test-support'

// Ticket #411: the record of a person says who invited them, from the invitation they accepted.

type Summary = { invitedBy?: { userId: string; name: string | null } | null }

async function recordOf({ token, company }: Caller, userId: string) {
  const response = await exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/people/${userId}`, {
    headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${token}`, Origin: ORIGIN },
  })
  expect(response.status).toBe(200)

  return response.json<Summary>()
}

async function world() {
  const northwind = await northwindWithPeople()
  const { owner, company, bea, rosa } = northwind

  return {
    ...northwind,
    asOwnerToken: { token: owner.token, company },
    asBeaToken: { token: bea.token, company },
    asRosaToken: { token: rosa.token, company },
  }
}

describe('who invited a member', () => {
  it('@id:companies-411-15 the record of who accepted an invitation says who sent it', async () => {
    const { asOwnerToken, asRosaToken, company, rosa, marta } = await world()
    const invitation = await inviteOne(asRosaToken, itemFor(company.id))
    await accept(company, { id: invitation.id, userId: marta.userId })

    expect((await recordOf(asOwnerToken, marta.userId)).invitedBy).toEqual({
      userId: rosa.userId,
      name: 'Rosa',
    })
  })

  it('@id:companies-411-15 who came without an invitation, or has one not accepted, has nobody', async () => {
    const { asOwnerToken, company, marta } = await world()
    const pending = await inviteOne(asOwnerToken, itemFor(company.id))
    await env.DB_SHARD_1.prepare('UPDATE core_members SET email = ? WHERE id = ? AND tenant_id = ?')
      .bind(pending.email, marta.memberId, company.id)
      .run()
    const cancelled = await inviteOne(asOwnerToken, itemFor(company.id, { name: 'eva' }))
    expect((await invitationsApi(asOwnerToken).cancel(cancelled.id)).status).toBe(204)

    expect((await recordOf(asOwnerToken, marta.userId)).invitedBy).toBeNull()
  })

  it('@id:companies-411-15 invited twice, the last one counts, also when who sent it is leaving', async () => {
    const { asOwnerToken, asRosaToken, company, owner, rosa, marta } = await world()
    const first = await inviteOne(asOwnerToken, itemFor(company.id))
    await accept(company, { id: first.id, userId: marta.userId })
    await setInvitation(company, { id: first.id, created_at: ago(DAY) })
    expect((await recordOf(asOwnerToken, marta.userId)).invitedBy?.userId).toBe(owner.userId)
    const last = await inviteOne(asRosaToken, itemFor(company.id))
    await accept(company, { id: last.id, userId: marta.userId })
    expect((await recordOf(asOwnerToken, marta.userId)).invitedBy?.userId).toBe(rosa.userId)

    await setMember(company, { memberId: rosa.memberId, status: 'leaving' })

    expect((await recordOf(asOwnerToken, marta.userId)).invitedBy).toBeNull()
  })

  it('@id:companies-411-25 who invited is not said to who does not see that person', async () => {
    const { asRosaToken, asBeaToken, company, tree, marta, bea } = await world()
    const fromAbove = await inviteOne(asRosaToken, itemFor(tree.almacenNorte.id))
    await accept(company, { id: fromAbove.id, userId: marta.userId })
    const own = await inviteOne(asBeaToken, itemFor(tree.sedeNorte.id, { name: 'eva' }))
    await accept(company, { id: own.id, userId: bea.userId })

    expect((await recordOf(asBeaToken, marta.userId)).invitedBy).toBeNull()
    expect((await recordOf(asBeaToken, bea.userId)).invitedBy).toEqual({
      userId: bea.userId,
      name: 'Bea',
    })
  })
})
