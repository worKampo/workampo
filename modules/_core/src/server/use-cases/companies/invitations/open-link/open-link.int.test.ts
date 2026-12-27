import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import {
  account,
  invitedToNorthwind,
  membersOf,
  opened,
  openLink,
  setCompanyStatus,
  switchUnitOff,
} from '../_shared/invitation-links.test-support'
import {
  addAccess,
  age,
  invitationsApi,
  memberEmail,
  readInvitation,
  rowOfInvitation,
  tokenOf,
} from '../_shared/invitations-api.test-support'

// Ticket #412: POST /api/invitations/open.

const INVALID = { state: 'invalid' }
const BROKEN = { state: 'broken' }

describe('opening the link of an invitation', () => {
  it('@id:companies-412-1 without a session it says who invites whom, to where and until when', async () => {
    const { invitation, link } = await invitedToNorthwind()

    expect(await opened(link)).toEqual({
      state: 'open',
      companyName: 'Northwind Logistics',
      invitedBy: 'Ana',
      email: invitation.email,
      expiresAt: invitation.expiresAt,
      accesses: [{ roleKey: 'member', unitNames: ['Sede Norte', 'Almacén Norte'] }],
      hasSession: false,
      needsName: false,
    })
  })

  it('the whole company has no unit names, and a unit that is off is left out', async () => {
    const { company, tree, invitation, link } = await invitedToNorthwind()
    await addAccess(company, { id: invitation.id, roleKey: 'viewer', unitId: company.id })
    await switchUnitOff(tree.almacenNorte.id)

    expect((await opened(link)).accesses).toEqual([{ roleKey: 'viewer', unitNames: [] }])
  })

  it('@id:companies-412-14 opening it with the session of the person invited accepts nothing', async () => {
    const { company, invitation, link } = await invitedToNorthwind()
    const ana = await account(invitation.email)

    expect(await opened(link, ana.session)).toMatchObject({
      state: 'open',
      hasSession: true,
      needsName: false,
    })
    expect(await rowOfInvitation(company, invitation.id)).toMatchObject({ status: 'pending' })
    expect(await membersOf(company, ana.userId)).toEqual({ members: [], memberships: [] })
  })

  it('@id:companies-412-11 @id:companies-412-17 it says that the name is missing', async () => {
    const { invitation, link } = await invitedToNorthwind()
    const ana = await account(invitation.email, null)

    expect(await opened(link, ana.session)).toMatchObject({ state: 'open', needsName: true })
  })

  it('@id:companies-412-4 with the session of someone else it is for another email', async () => {
    const { invitation, link, luis } = await invitedToNorthwind()
    const other = await account(`ana.garcia.${crypto.randomUUID()}@example.com`)
    const expected = {
      state: 'other_email',
      companyName: 'Northwind Logistics',
      invitedBy: 'Ana',
      email: invitation.email,
    }

    expect(await opened(link, other.session)).toEqual(expected)
    // Also for who is already in the company.
    expect(await opened(link, luis.token)).toEqual(expected)
  })

  it('@id:companies-412-5 a member sees they are in, whether the link still works or not', async () => {
    const { company, asOwnerToken, invitation, link, luis } = await invitedToNorthwind()
    const expected = {
      state: 'member',
      companyName: 'Northwind Logistics',
      url: expect.stringContaining(`/c/${company.slug}/`),
    }
    expect((await invitationsApi(asOwnerToken).cancel(invitation.id)).status).toBe(204)

    expect(await opened(link, luis.token)).toEqual(expected)
    // Without a session nobody knows who they are.
    expect(await opened(link)).toEqual(INVALID)
  })

  it('@id:companies-412-12 an expired one names who invited and carries no email', async () => {
    const { company, asOwnerToken, invitation, link, owner } = await invitedToNorthwind()
    const inviterEmail = await memberEmail(company, {
      ...owner,
      memberId: owner.memberId,
    })
    await age(company, { id: invitation.id, days: 8 })

    const response = await openLink(link)
    const text = await response.text()

    expect(JSON.parse(text)).toEqual({
      state: 'expired',
      companyName: 'Northwind Logistics',
      invitedBy: 'Ana',
      expiresAt: expect.any(String),
    })
    expect(text).not.toContain(inviterEmail)
    expect((await readInvitation(asOwnerToken, invitation.id)).id).toBe(invitation.id)
  })

  it('@id:companies-412-12 who invited without a name is not named by their email', async () => {
    const { company, link, owner } = await invitedToNorthwind()
    await env.DB_SHARD_1.prepare('UPDATE core_members SET name = NULL WHERE id = ?')
      .bind(owner.memberId)
      .run()

    expect(await opened(link)).toMatchObject({ companyName: company.name, invitedBy: null })
  })

  it('@id:companies-412-13 who invited and left the company is not named, and the link still works', async () => {
    const { link, owner } = await invitedToNorthwind()
    await env.DB_SHARD_1.prepare("UPDATE core_members SET status = 'leaving' WHERE id = ?")
      .bind(owner.memberId)
      .run()

    expect(await opened(link)).toMatchObject({ state: 'open', invitedBy: null })
  })

  it('@id:companies-412-6 @id:companies-412-9 a cancelled or renewed link is no longer valid and names nobody', async () => {
    const { asOwnerToken, invitation, link } = await invitedToNorthwind()
    expect((await invitationsApi(asOwnerToken).renew(invitation.id)).status).toBe(200)

    expect(await opened(link)).toEqual(INVALID)
    const renewed = tokenOf(await readInvitation(asOwnerToken, invitation.id))
    expect(await opened(renewed)).toMatchObject({ state: 'open' })
    expect((await invitationsApi(asOwnerToken).cancel(invitation.id)).status).toBe(204)
    expect(await opened(renewed)).toEqual(INVALID)
  })

  it('@id:companies-412-10 with its only unit off it is no longer valid', async () => {
    const { tree, link } = await invitedToNorthwind()
    await switchUnitOff(tree.almacenNorte.id)

    expect(await opened(link)).toEqual(INVALID)
  })

  it('@id:companies-412-7 a link cut short, made up or of a company nobody can enter does not work', async () => {
    const { company, link } = await invitedToNorthwind()
    const madeUp = 'A'.repeat(64)

    for (const token of ['', 'x', link.slice(0, -1), `${link}A`, madeUp, '../../etc'])
      expect(await opened(token), token).toEqual(BROKEN)
    await setCompanyStatus(company, 'deleting')
    expect(await opened(link)).toEqual(BROKEN)
  })

  it('a body with no text for the token is a 400', async () => {
    for (const token of [undefined, null, 7, 'A'.repeat(2000)])
      expect((await openLink(token)).status).toBe(400)
  })
})
