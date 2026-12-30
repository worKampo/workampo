import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import {
  acceptLink,
  account,
  invitedToNorthwind,
  membersOf,
  opened,
  setCompanyStatus,
  switchUnitOff,
} from '../_shared/invitation-links.test-support'
import {
  addAccess,
  age,
  invitationsApi,
  readInvitation,
  rowOfInvitation,
  tokenOf,
} from '../_shared/invitations-api.test-support'

// Ticket #412: POST /api/invitations/accept.

const NOT_FOUND = { status: 404, code: 'companies.not_found' }
const INVALID = { status: 409, code: 'companies.invitation_invalid' }
const EXPIRED = { status: 409, code: 'companies.invitation_expired' }
const OTHER_EMAIL = { status: 403, code: 'companies.invitation_other_email' }
const NO_NAME = { status: 400, code: 'companies.user_name_required' }
const OUT = { members: [], memberships: [] }

async function invited(options?: Parameters<typeof invitedToNorthwind>[0]) {
  const northwind = await invitedToNorthwind(options)

  return { ...northwind, ana: await account(northwind.invitation.email) }
}

const accessesOf = async (tenantId: string, memberId: unknown) =>
  (
    await env.DB_SHARD_1.prepare(
      'SELECT role_key, unit_id FROM core_member_access WHERE tenant_id = ? AND member_id = ?',
    )
      .bind(tenantId, memberId)
      .all()
  ).results

const acceptances = async (tenantId: string) =>
  (await entriesOf(tenantId)).filter(({ action }) => action === 'core.members.invitation_accepted')

describe('accepting an invitation', () => {
  it('@id:companies-412-1 @id:companies-412-2 puts the person in the company with the access of the invitation, and uses the link up', async () => {
    const { company, tree, invitation, link, ana } = await invited()

    const response = await acceptLink(link, ana.session)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      companyName: 'Northwind Logistics',
      url: expect.stringContaining(`/c/${company.slug}/`),
      accesses: [{ roleKey: 'member', unitNames: ['Sede Norte', 'Almacén Norte'] }],
    })
    const { members, memberships } = await membersOf(company, ana.userId)
    expect(members).toEqual([
      expect.objectContaining({ status: 'active', name: 'Ana', email: invitation.email }),
    ])
    expect(memberships).toEqual([
      expect.objectContaining({ id: members[0]?.id, status: 'active', main_role: null }),
    ])
    expect(await accessesOf(company.id, members[0]?.id)).toEqual([
      { role_key: 'member', unit_id: tree.almacenNorte.id },
    ])
    expect(await rowOfInvitation(company, invitation.id)).toMatchObject({
      status: 'accepted',
      token: null,
      accepted_user_id: ana.userId,
    })
    expect(await opened(link)).toEqual({ state: 'invalid' })
  })

  it('several accesses come together, and the one on the whole company is the main role', async () => {
    const { company, invitation, link, ana } = await invited()
    await addAccess(company, { id: invitation.id, roleKey: 'viewer', unitId: company.id })

    const response = await acceptLink(link, ana.session)

    const { accesses } = await response.json<{ accesses: unknown[] }>()
    expect(accesses).toHaveLength(2)
    expect(accesses).toContainEqual({ roleKey: 'viewer', unitNames: [] })
    const { members, memberships } = await membersOf(company, ana.userId)
    expect(memberships).toEqual([expect.objectContaining({ main_role: 'viewer' })])
    expect(await accessesOf(company.id, members[0]?.id)).toHaveLength(2)
  })

  it('leaves one entry in the history, by the person and about them', async () => {
    const { company, tree, link, ana } = await invited()

    await acceptLink(link, ana.session)

    const entries = await acceptances(company.id)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ actor_id: ana.userId, target_id: ana.userId })
    expect(JSON.stringify(entries)).toContain(tree.almacenNorte.id)
    expect(JSON.stringify(entries)).not.toContain(link)
  })

  it('@id:companies-412-5 accepting again, even twice at once, leaves one member and is not an error', async () => {
    const { company, link, ana } = await invited()

    const both = await Promise.all([acceptLink(link, ana.session), acceptLink(link, ana.session)])

    expect(both.map(({ status }) => status)).toEqual([200, 200])
    const { members, memberships } = await membersOf(company, ana.userId)
    expect([members.length, memberships.length]).toEqual([1, 1])
    expect(await acceptances(company.id)).toHaveLength(1)
  })

  it('an acceptance cut before the list of companies was written is finished on repeating it', async () => {
    const { company, link, ana } = await invited()
    await acceptLink(link, ana.session)
    // The row of the list is what the cut left out.
    await env.DB_GLOBAL.prepare(
      'DELETE FROM core_user_membership WHERE tenant_id = ? AND user_id = ?',
    )
      .bind(company.id, ana.userId)
      .run()

    expect((await acceptLink(link, ana.session)).status).toBe(200)

    const { members, memberships } = await membersOf(company, ana.userId)
    expect(memberships).toEqual([expect.objectContaining({ id: members[0]?.id })])
  })

  it('an acceptance cut there is finished too when the list still had the row of an earlier member', async () => {
    const { company, link, ana } = await invited()
    await acceptLink(link, ana.session)
    // The row a removal never took away: the cut left it as it was.
    await env.DB_GLOBAL.prepare(
      "UPDATE core_user_membership SET id = ?, status = 'leaving' WHERE tenant_id = ? AND user_id = ?",
    )
      .bind(crypto.randomUUID(), company.id, ana.userId)
      .run()

    expect((await acceptLink(link, ana.session)).status).toBe(200)

    const { members, memberships } = await membersOf(company, ana.userId)
    expect(memberships).toEqual([expect.objectContaining({ id: members[0]?.id, status: 'active' })])
  })

  it('@id:companies-412-4 nobody accepts the invitation of another email', async () => {
    const { company, invitation, link } = await invited()
    const other = await account(`ana.garcia.${crypto.randomUUID()}@example.com`)

    await expectProblem(await acceptLink(link, other.session), OTHER_EMAIL)

    expect(await membersOf(company, other.userId)).toEqual(OUT)
    expect(await rowOfInvitation(company, invitation.id)).toMatchObject({ status: 'pending' })
  })

  it('@id:companies-412-6 an expired one is refused and nobody enters', async () => {
    const { company, invitation, link, ana } = await invited()
    await age(company, { id: invitation.id, days: 8 })

    await expectProblem(await acceptLink(link, ana.session), EXPIRED)
    expect(await membersOf(company, ana.userId)).toEqual(OUT)
  })

  it('@id:companies-412-6 @id:companies-412-9 a renewed or cancelled link is refused, and the new one works', async () => {
    const { company, asOwnerToken, invitation, link, ana } = await invited()
    expect((await invitationsApi(asOwnerToken).renew(invitation.id)).status).toBe(200)

    await expectProblem(await acceptLink(link, ana.session), INVALID)
    expect(await membersOf(company, ana.userId)).toEqual(OUT)
    const renewed = tokenOf(await readInvitation(asOwnerToken, invitation.id))
    expect((await acceptLink(renewed, ana.session)).status).toBe(200)
  })

  it('@id:companies-412-10 with its only unit off, or its company closed, nobody enters', async () => {
    const { company, tree, link, ana } = await invited()
    await switchUnitOff(tree.almacenNorte.id)
    await expectProblem(await acceptLink(link, ana.session), INVALID)

    await setCompanyStatus(company, 'deleting')
    await expectProblem(await acceptLink(link, ana.session), NOT_FOUND)
    expect(await membersOf(company, ana.userId)).toEqual(OUT)
  })

  it('@id:companies-412-11 without a name it is refused and the invitation stays open', async () => {
    const { company, invitation, link } = await invitedToNorthwind()
    const ana = await account(invitation.email, null)

    await expectProblem(await acceptLink(link, ana.session), NO_NAME)
    expect(await membersOf(company, ana.userId)).toEqual(OUT)
    expect(await opened(link, ana.session)).toMatchObject({ state: 'open', needsName: true })
  })

  it('@id:companies-412-13 it still works when who invited is on their way out', async () => {
    const { owner, link, ana } = await invited()
    await env.DB_SHARD_1.prepare("UPDATE core_member SET status = 'leaving' WHERE id = ?")
      .bind(owner.memberId)
      .run()

    expect((await acceptLink(link, ana.session)).status).toBe(200)
  })

  it('needs a session', async () => {
    const { link } = await invitedToNorthwind()

    await expectProblem(await acceptLink(link), { status: 401, code: 'access.unauthenticated' })
  })
})
