import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { unitNames } from '../../history/history.test-support'
import { accessesOf, recording } from '../../members/_shared/members.test-support'
import { accessEntries, entryOf } from '../../members/access-change/access-change.test-support'
import {
  acceptLink,
  account,
  membersOf,
  switchUnitOff,
} from '../_shared/invitation-links.test-support'
import {
  accept,
  addAccess,
  age,
  readInvitation,
  rowOfInvitation,
} from '../_shared/invitations-api.test-support'
import { changeInvitationAccess } from './invitation-access-change.logic'
import { example, invitationAccessesApi } from './invitation-access-change.test-support'

// Ticket #692: giving, changing and removing an access of a pending invitation. It starts as a member in Almacén Norte.

const NOT_FOUND = { status: 404, code: 'companies.not_found' }
const LAST = { status: 409, code: 'companies.invitation_last_access' }

describe('changing the accesses of an invitation', () => {
  it('@id:companies-692-1 another one is given, and the link is the same', async () => {
    const { tree, owner, id, invitation, asOwnerToken } = await example()

    const response = await owner.give(id, { unitId: tree.almacenSur.id, roleKey: 'viewer' })

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      unitId: tree.almacenSur.id,
      roleKey: 'viewer',
      changes: [{ id: expect.any(String), action: 'core.members.access_given' }],
    })
    const read = await readInvitation(asOwnerToken, id)
    expect(read).toMatchObject({ link: invitation.link, hasOneAccess: false })
    expect(read.accesses.map(({ roleKey, unit }) => [unit.name, roleKey]).sort()).toEqual([
      ['Almacén Norte', 'member'],
      ['Almacén Sur', 'viewer'],
    ])
  })

  it('there is one per unit: another role there changes it, and the same one writes nothing', async () => {
    const { company, tree, owner, id, roles } = await example()
    const unitId = tree.almacenNorte.id

    await entryOf(owner.give(id, { unitId, roleKey: 'admin' }))
    const again = await owner.change(id, { unitId, roleKey: 'admin' })

    expect(await again.json()).toEqual({ unitId, roleKey: 'admin', changes: [] })
    expect(await roles()).toEqual({ [unitId]: 'admin' })
    expect(await accessEntries(company)).toHaveLength(1)
  })

  it('@id:companies-692-3 the only one is not removed, nor the last on a unit that is on', async () => {
    const { company, tree, owner, id, roles, asOwnerToken } = await example()
    const unitId = tree.almacenNorte.id
    expect(await readInvitation(asOwnerToken, id)).toMatchObject({ hasOneAccess: true })

    await expectProblem(await owner.remove(id, unitId), LAST)
    await addAccess(company, { id, roleKey: 'viewer', unitId: tree.finanzas.id })
    await switchUnitOff(tree.finanzas.id)
    await expectProblem(await owner.remove(id, unitId), LAST)

    expect(await roles()).toMatchObject({ [unitId]: 'member' })
    expect(await readInvitation(asOwnerToken, id)).toMatchObject({ hasOneAccess: true })
    expect(await accessEntries(company)).toEqual([])
  })

  it('of two removals at once, one access stays', async () => {
    const { company, tree, owner, id, roles } = await example()
    await addAccess(company, { id, roleKey: 'viewer', unitId: tree.finanzas.id })

    const answers = await Promise.all(
      [tree.almacenNorte.id, tree.finanzas.id].map((unitId) => owner.remove(id, unitId)),
    )

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(Object.keys(await roles())).toHaveLength(1)
  })

  it('@id:companies-692-4 an administrator of a branch changes only what is inside it, with roles held there', async () => {
    const { company, tree, asBea, id, roles } = await example()
    await addAccess(company, { id, roleKey: 'viewer', unitId: tree.finanzas.id })
    const before = await roles()
    const inside = tree.sedeNorte.id

    for (const unitId of [tree.finanzas.id, tree.sedeSur.id, company.id, crypto.randomUUID()]) {
      await expectProblem(await asBea.give(id, { unitId, roleKey: 'member' }), NOT_FOUND)
      await expectProblem(await asBea.change(id, { unitId, roleKey: 'member' }), NOT_FOUND)
      await expectProblem(await asBea.remove(id, unitId), NOT_FOUND)
    }
    for (const roleKey of ['owner', 'made-up'])
      await expectProblem(await asBea.give(id, { unitId: inside, roleKey }), {
        status: 403,
        code: 'companies.role_not_held',
      })
    expect(await roles()).toEqual(before)

    await entryOf(asBea.give(id, { unitId: inside, roleKey: 'admin' }))
    await entryOf(asBea.remove(id, inside))
    // Not the last one: there is another that she does not see.
    await entryOf(asBea.remove(id, tree.almacenNorte.id))
    expect(await roles()).toEqual({ [tree.finanzas.id]: 'viewer' })
  })

  it('@id:companies-692-4 an invitation with nothing in the branch is not found, even to give inside it', async () => {
    const { company, tree, owner, asBea, id, roles } = await example()
    await entryOf(owner.give(id, { unitId: tree.finanzas.id, roleKey: 'member' }))
    await entryOf(owner.remove(id, tree.almacenNorte.id))

    await expectProblem(
      await asBea.give(id, { unitId: tree.sedeNorte.id, roleKey: 'member' }),
      NOT_FOUND,
    )
    expect(await roles()).toEqual({ [tree.finanzas.id]: 'member' })
    expect(await accessEntries(company)).toHaveLength(2)
  })

  it('who manages people nowhere gets the 403, whatever they ask', async () => {
    const { tree, asLuis, id } = await example()
    const unitId = tree.almacenNorte.id
    const forbidden = { status: 403, code: 'companies.forbidden' }

    for (const asked of [id, crypto.randomUUID()]) {
      await expectProblem(await asLuis.give(asked, { unitId, roleKey: 'viewer' }), forbidden)
      await expectProblem(await asLuis.change(asked, { unitId, roleKey: 'viewer' }), forbidden)
      await expectProblem(await asLuis.remove(asked, unitId), forbidden)
    }
  })

  it('an access it has not, a unit turned off and an invitation of nobody are not found', async () => {
    const { tree, owner, id, roles } = await example()
    const unitId = tree.finanzas.id
    const before = await roles()

    await expectProblem(await owner.change(id, { unitId, roleKey: 'viewer' }), NOT_FOUND)
    await expectProblem(await owner.remove(id, unitId), NOT_FOUND)
    await switchUnitOff(unitId)
    await expectProblem(await owner.give(id, { unitId, roleKey: 'viewer' }), NOT_FOUND)
    await expectProblem(
      await owner.give(crypto.randomUUID(), { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
      NOT_FOUND,
    )
    expect(await roles()).toEqual(before)
  })

  it('a request without its key, its unit or its role is invalid', async () => {
    const { tree, owner, id } = await example()
    const unitId = tree.sedeSur.id
    const invalid = { status: 400, code: 'companies.invalid_request' }

    await expectProblem(await owner.give(id, { unitId, roleKey: 'viewer', key: null }), invalid)
    await expectProblem(await owner.give(id, { unitId }), invalid)
    await expectProblem(await owner.give(id, { roleKey: 'viewer' }), invalid)
    await expectProblem(await owner.change(id, { unitId }), invalid)
  })

  it('has the limit of changes of the company, and a change of nothing does not count', async () => {
    const { tree, id, asOwnerToken } = await example()
    const owner = invitationAccessesApi(asOwnerToken, { limit: 1 })
    const unitId = tree.almacenNorte.id

    expect((await owner.change(id, { unitId, roleKey: 'member' })).status).toBe(200)
    expect((await owner.change(id, { unitId, roleKey: 'viewer' })).status).toBe(200)
    await expectProblem(await owner.change(id, { unitId, roleKey: 'admin' }), {
      status: 429,
      code: 'api.too_many_changes',
    })
  })
})

describe('an invitation that is no longer pending', () => {
  it('@id:companies-692-6 accepted, cancelled or expired, nothing is saved', async () => {
    const { company, tree, luis, owner, id, roles } = await example()
    await addAccess(company, { id, roleKey: 'viewer', unitId: tree.finanzas.id })
    const before = await roles()
    const refused = async (code: string) => {
      const problem = { status: 409, code }
      const unitId = tree.finanzas.id
      await expectProblem(
        await owner.give(id, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
        problem,
      )
      await expectProblem(await owner.change(id, { unitId, roleKey: 'admin' }), problem)
      await expectProblem(await owner.remove(id, unitId), problem)
    }

    await age(company, { id, days: 8 })
    await refused('companies.invitation_expired')
    await accept(company, { id, userId: luis.userId })
    await refused('companies.invitation_invalid')

    expect(await roles()).toEqual(before)
    expect(await accessEntries(company)).toEqual([])
  })

  it('@id:companies-692-6 cancelled, nothing is saved either', async () => {
    const { tree, owner, id, roles } = await example()
    const before = await roles()
    expect((await owner.cancel(id)).status).toBe(204)

    await expectProblem(
      await owner.change(id, { unitId: tree.almacenNorte.id, roleKey: 'viewer' }),
      { status: 409, code: 'companies.invitation_invalid' },
    )
    expect(await roles()).toEqual(before)
  })
})

describe('an invitation that stops being pending between the read and the write of a change', () => {
  type Example = Awaited<ReturnType<typeof example>>
  const ends: [string, string, (example: Example) => Promise<unknown>][] = [
    [
      'accepted',
      'companies.invitation_invalid',
      ({ company, id, luis }) => accept(company, { id, userId: luis.userId }),
    ],
    ['cancelled', 'companies.invitation_invalid', ({ owner, id }) => owner.cancel(id)],
    ['expired', 'companies.invitation_expired', ({ company, id }) => age(company, { id, days: 8 })],
  ]

  // biome-ignore lint/complexity/useMaxParams: the signature is the table's.
  it.each(ends)('@id:companies-692-6 %s meanwhile, nothing is saved', async (_, code, end) => {
    const invited = await example()
    const { company, tree, asOwner, id, roles } = invited
    const before = await roles()
    const { env: dbs } = recording(() => end(invited))

    await expect(
      changeInvitationAccess(dbs, {
        company: asOwner,
        invitationId: id,
        unitId: tree.almacenNorte.id,
        change: { kind: 'change', roleKey: 'viewer' },
      }),
    ).rejects.toMatchObject({ code })

    expect(await roles()).toEqual(before)
    expect(await accessEntries(company)).toEqual([])
  })
})

describe('accepting it after a change', () => {
  it('@id:companies-692-5 with the same link, they come in with the accesses it has then', async () => {
    const { company, tree, owner, id, invitation, link } = await example()
    await entryOf(owner.change(id, { unitId: tree.almacenNorte.id, roleKey: 'viewer' }))
    await entryOf(owner.give(id, { unitId: tree.finanzas.id, roleKey: 'admin' }))
    const { session, userId } = await account(invitation.email)

    expect((await acceptLink(link, session)).status).toBe(200)

    expect(await rowOfInvitation(company, id)).toMatchObject({ status: 'accepted' })
    const [member] = (await membersOf(company, userId)).members
    const given = await accessesOf(company, String(member?.id))
    expect(Object.fromEntries(given.map(({ unit_id, role_key }) => [unit_id, role_key]))).toEqual({
      [tree.almacenNorte.id]: 'viewer',
      [tree.finanzas.id]: 'admin',
    })
  })
})

describe('in the history', () => {
  it('@id:companies-692-7 each change leaves its entry, about the invitation and in the unit', async () => {
    const { company, tree, owner, ownerId, id } = await example()
    const unitId = tree.almacenSur.id

    await entryOf(owner.give(id, { unitId, roleKey: 'member' }))
    await entryOf(owner.change(id, { unitId, roleKey: 'admin' }))
    await entryOf(owner.remove(id, unitId))

    const entries = await accessEntries(company)
    expect(entries.map(({ action }) => action)).toEqual([
      'core.members.access_given',
      'core.members.access_changed',
      'core.members.access_removed',
    ])
    for (const entry of entries) {
      expect(entry).toMatchObject({ actor_id: ownerId, target_id: id, undoesId: null })
      expect(unitNames(entry)).toEqual({
        direct: ['Almacén Sur'],
        above: expect.arrayContaining(['Sede Sur']),
      })
    }
  })
})
