import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { turnOff } from '../../members/list-members/list-members.test-support'
import { ownCompany } from '../../units/units.test-support'
import {
  DAY,
  emailFor,
  type Invitation,
  invitationRows,
  invitationsApi,
  invite,
  inviteOne,
  itemFor,
  tokenOf,
} from '../_shared/invitations-api.test-support'

// Ticket #411: POST /api/t/:slug/invitations, what it creates and answers. The refusals are in
// create-invitations.refusals.int.test.ts, the limit in create-invitations.limit.int.test.ts.

async function asOwner() {
  const northwind = await northwindWithPeople()
  const { owner, company } = northwind

  return { ...northwind, caller: { token: owner.token, company } }
}

describe('inviting people', () => {
  it('@id:companies-411-1 two emails with a role and a unit get an invitation and a link each, in the order sent', async () => {
    const { caller, tree, owner } = await asOwner()
    const ana = itemFor(tree.sedeNorte.id, { name: 'ana' })
    const luis = itemFor(tree.sedeNorte.id, { name: 'luis' })

    const response = await invitationsApi(caller).create([ana, luis])

    expect(response.status).toBe(201)
    const { items } = await response.json<{ items: Invitation[] }>()
    expect(items.map((item) => item.email)).toEqual([ana.email, luis.email])
    for (const item of items) {
      expect(item).toEqual({
        id: expect.any(String),
        altKey: expect.stringMatching(/^[A-Z]{3}-[0-9]{4}$/),
        email: expect.any(String),
        link: expect.stringMatching(/\/invite\/[A-Za-z0-9_-]{64}$/),
        expiresAt: expect.any(String),
        createdAt: expect.any(String),
        invitedBy: { userId: owner.userId, name: expect.any(String) },
        hasOneAccess: true,
        accesses: [
          { roleKey: 'member', unit: { id: tree.sedeNorte.id, name: 'Sede Norte', isRoot: false } },
        ],
      })
      expect(Date.parse(item.expiresAt) - Date.parse(item.createdAt)).toBe(7 * DAY)
    }
    expect(new Set(items.map(tokenOf)).size).toBe(2)
  })

  it('@id:companies-411-14 one person alone gets their link, to send it themselves', async () => {
    const { caller, company } = await asOwner()

    const invitation = await inviteOne(caller, itemFor(company.id))

    expect(invitation.link).toContain('/invite/')
  })

  it("@id:companies-411-30 the link's token is the company's id and 32 random bytes, and says no name nor address", async () => {
    const { caller, company } = await asOwner()

    const invitation = await inviteOne(caller, itemFor(company.id))

    const token = atob(tokenOf(invitation).replaceAll('-', '+').replaceAll('_', '/'))
    const hex = Array.from(token.slice(0, 16), (byte) =>
      byte.charCodeAt(0).toString(16).padStart(2, '0'),
    ).join('')
    expect(token).toHaveLength(48)
    expect(hex).toBe(company.id.replaceAll('-', ''))
    expect(invitation.link).not.toContain(company.slug)
    expect(invitation.link?.toLowerCase()).not.toContain('northwind')
    expect(invitation.accesses).toEqual([
      { roleKey: 'member', unit: { id: company.id, name: company.name, isRoot: true } },
    ])
  })

  for (const roleKey of ['admin', 'member', 'viewer'])
    it(`@id:companies-411-1 the owner invites with the role ${roleKey}`, async () => {
      const { caller, tree } = await asOwner()

      const invitation = await inviteOne(caller, itemFor(tree.finanzas.id, { roleKey }))

      expect(invitation.accesses).toMatchObject([{ roleKey }])
    })

  it('@id:companies-411-16 the email is kept without spaces around and in lower case', async () => {
    const { caller, company } = await asOwner()
    const written = emailFor('Ana.LOPEZ+equipo')

    const invitation = await inviteOne(caller, {
      email: `  ${written.toUpperCase()}\t`,
      roleKey: 'member',
      unitId: company.id,
    })

    expect(invitation.email).toBe(written.toLowerCase())
    expect((await invitationRows(company)).map((row) => row.email)).toEqual([written.toLowerCase()])
  })

  it('@id:companies-411-16 an address with letters outside ASCII is invited or refused, never a failure', async () => {
    const { caller, company } = await asOwner()
    await inviteOne(caller, itemFor(company.id))

    const response = await invitationsApi(caller).create([
      { email: 'josé.núñez@example.com', roleKey: 'member', unitId: company.id },
    ])

    expect([201, 400]).toContain(response.status)
  })

  it('@id:companies-411-17 fifty people in one request are all invited', async () => {
    const { caller, company } = await asOwner()
    await changeLimitTo(null, { key: coreLimits['core.max-people'].key, tenantId: company.id })

    const invitations = await invite(
      caller,
      Array.from({ length: 50 }, (_, n) => itemFor(company.id, { name: `p${n}` })),
    )

    expect(invitations).toHaveLength(50)
    expect(await invitationRows(company)).toHaveLength(50)
  })

  it('@id:companies-411-17 none, fifty one, no list or an incomplete item are a 400 and invite nobody', async () => {
    const { caller, company } = await asOwner()
    await inviteOne(caller, itemFor(company.id))
    const before = await invitationRows(company)
    const bodies: unknown[] = [
      { items: [] },
      { items: Array.from({ length: 51 }, (_, n) => itemFor(company.id, { name: `p${n}` })) },
      {},
      { items: null },
      [itemFor(company.id)],
      { items: [{ roleKey: 'member', unitId: company.id }] },
      { items: [{ email: emailFor('x'), unitId: company.id }] },
      { items: [{ email: emailFor('x'), roleKey: 'member' }] },
      { items: [{ email: null, roleKey: 'member', unitId: company.id }] },
    ]

    for (const body of bodies)
      await expectProblem(await invitationsApi(caller).send(body), {
        status: 400,
        code: 'companies.invalid_request',
      })
    expect(await invitationRows(company)).toEqual(before)
  })
})

describe('the Idempotency-Key of an invitation', () => {
  it('@id:companies-411-33 without a key, or with one that is no UUID, nothing is created', async () => {
    const { caller, company } = await asOwner()
    await inviteOne(caller, itemFor(company.id))
    const before = await invitationRows(company)

    for (const key of [null, '', 'not-a-uuid'])
      await expectProblem(await invitationsApi(caller).create([itemFor(company.id)], key), {
        status: 400,
        code: 'companies.invalid_request',
      })
    expect(await invitationRows(company)).toEqual(before)
  })

  it('@id:companies-411-33 the same key and body again gives the same invitations, created once', async () => {
    const { caller, company } = await asOwner()
    const items = [itemFor(company.id, { name: 'ana' }), itemFor(company.id, { name: 'luis' })]
    const key = crypto.randomUUID()

    const first = await invitationsApi(caller).create(items, key)
    const again = await invitationsApi(caller).create(items, key)

    expect(first.status).toBe(201)
    expect(again.status).toBe(201)
    expect(await again.json()).toEqual(await first.json())
    expect(await invitationRows(company)).toHaveLength(2)
  })

  it('@id:companies-411-33 the same key with another body answers 422 and creates nothing', async () => {
    const { caller, company, tree } = await asOwner()
    const item = itemFor(company.id)
    const key = crypto.randomUUID()
    expect((await invitationsApi(caller).create([item], key)).status).toBe(201)
    const before = await invitationRows(company)

    for (const items of [
      [itemFor(company.id, { name: 'otra' })],
      [{ ...item, roleKey: 'viewer' }],
      [{ ...item, unitId: tree.finanzas.id }],
      [item, itemFor(company.id, { name: 'otra' })],
    ])
      await expectProblem(await invitationsApi(caller).create(items, key), {
        status: 422,
        code: 'companies.idempotency_mismatch',
      })
    expect(await invitationRows(company)).toEqual(before)
  })

  it('@id:companies-411-33 the same key sent by someone else does not give them the links', async () => {
    const { caller, company, rosa } = await asOwner()
    const items = [itemFor(company.id)]
    const key = crypto.randomUUID()
    expect((await invitationsApi(caller).create(items, key)).status).toBe(201)

    await expectProblem(await invitationsApi({ token: rosa.token, company }).create(items, key), {
      status: 422,
      code: 'companies.idempotency_mismatch',
    })
  })

  it('@id:companies-411-33 the same key again gives no link to who can no longer invite there', async () => {
    const { company, tree, bea } = await asOwner()
    const api = invitationsApi({ token: bea.token, company })
    const items = [itemFor(tree.sedeNorte.id, { roleKey: 'admin' })]
    const key = crypto.randomUUID()
    expect((await api.create(items, key)).status).toBe(201)
    const only = async (access: { roleKey: string; unitId: string }) => {
      await env.DB_SHARD_1.prepare(
        'UPDATE core_member_access SET role_key = ?, unit_id = ? WHERE tenant_id = ? AND member_id = ?',
      )
        .bind(access.roleKey, access.unitId, company.id, bea.memberId)
        .run()
    }

    await only({ roleKey: 'admin', unitId: tree.sedeSur.id })
    await expectProblem(await api.create(items, key), { status: 404, code: 'companies.not_found' })
    await only({ roleKey: 'viewer', unitId: tree.sedeNorte.id })
    await expectProblem(await api.create(items, key), { status: 403, code: 'companies.forbidden' })
  })

  it('@id:companies-411-33 the same key again with one of its units turned off is a 404, not part of them', async () => {
    const { caller, company, tree } = await asOwner()
    const api = invitationsApi(caller)
    const items = [itemFor(tree.sedeNorte.id), itemFor(tree.sedeSur.id, { name: 'luis' })]
    const key = crypto.randomUUID()
    expect((await api.create(items, key)).status).toBe(201)

    await turnOff(company, tree.sedeSur.id)

    await expectProblem(await api.create(items, key), { status: 404, code: 'companies.not_found' })
    expect(await invitationRows(company)).toHaveLength(2)
  })

  it('@id:companies-411-33 the same key in another company is independent', async () => {
    const { caller, company } = await asOwner()
    const other = await ownCompany('Contoso')
    const theirs = { token: other.owner.token, company: other.company }
    const key = crypto.randomUUID()
    expect((await invitationsApi(caller).create([itemFor(company.id)], key)).status).toBe(201)

    const response = await invitationsApi(theirs).create([itemFor(other.company.id)], key)

    expect(response.status).toBe(201)
    expect(await invitationRows(other.company)).toHaveLength(1)
  })
})

describe('two requests at once', () => {
  it('@id:companies-411-19 the same email with two keys is invited once: one 201, one 409', async () => {
    for (let round = 0; round < 5; round++) {
      const { caller, company } = await asOwner()
      const item = itemFor(company.id)

      const answers = await Promise.all([
        invitationsApi(caller).create([item]),
        invitationsApi(caller).create([{ ...item, email: item.email.toUpperCase() }]),
      ])

      expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409])
      const refused = answers.find((answer) => answer.status === 409)
      expect(await refused?.json()).toMatchObject({ code: 'companies.already_invited' })
      expect(await invitationRows(company)).toHaveLength(1)
    }
  })

  it('@id:companies-411-19 the same request twice with one key creates one', async () => {
    const { caller, company } = await asOwner()
    const items = [itemFor(company.id)]
    const key = crypto.randomUUID()

    const answers = await Promise.all([
      invitationsApi(caller).create(items, key),
      invitationsApi(caller).create(items, key),
    ])

    expect(answers.map((answer) => answer.status)).toEqual([201, 201])
    const [a, b] = await Promise.all(answers.map((answer) => answer.json()))
    expect(a).toEqual(b)
    expect(await invitationRows(company)).toHaveLength(1)
  })
})
