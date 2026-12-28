import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember } from '../../units/units.test-support'
import { allAccesses, recording, setLeaving } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { changeAccess } from '../change-access/change-access.logic'
import { giveAccess } from '../give-access/give-access.logic'
import { removeAccess } from '../remove-access/remove-access.logic'
import { accessEntries, accessesApi, entryOf, rolesOf } from './access-change.test-support'

// Ticket #721: accesses are given, changed and removed only to whom the caller sees in Equipo. Bea, admin only of Sede
// Norte, does not see Luis (Finanzas) nor the owner; Marta, in Almacén Norte and in Sede Sur, she does.

const NOT_FOUND = { status: 404, code: 'companies.not_found' }
const OWNERS = { status: 403, code: 'companies.access_owner' }

async function example() {
  const base = await northwindWithPeople()
  const { company, bea, rosa, owner } = base

  return {
    ...base,
    beaApi: accessesApi(bea.token, company),
    rosaApi: accessesApi(rosa.token, company),
    ownerApi: accessesApi(owner.token, company),
  }
}

type Api = ReturnType<typeof accessesApi>

// Everything that can be asked about the accesses of a person in a unit.
const asks = (api: Api, { userId, unitId }: { userId: string; unitId: string }) => [
  () => api.give(userId, { unitId, roleKey: 'viewer' }),
  () => api.give(userId, { unitId, roleKey: 'owner' }),
  () => api.change(userId, { unitId, roleKey: 'viewer' }),
  () => api.remove(userId, unitId),
]

describe('the accesses of someone the caller does not see', () => {
  it('@id:companies-721-2 are not found, as those of someone of no company, and nothing is written', async () => {
    const { company, tree, luis, beaApi } = await example()
    const before = await allAccesses(company)

    for (const unitId of [tree.almacenNorte.id, tree.finanzas.id])
      for (const userId of [luis.userId, crypto.randomUUID()])
        for (const ask of asks(beaApi, { userId, unitId }))
          await expectProblem(await ask(), NOT_FOUND)

    expect(await allAccesses(company)).toEqual(before)
    expect(await accessEntries(company)).toEqual([])
  })

  it('@id:companies-721-2 are refused after one read: no change is counted', async () => {
    const { tree, luis, asBea } = await example()
    const request = { company: asBea, memberId: luis.memberId, unitId: tree.almacenNorte.id }

    for (const change of [
      (dbs: typeof env) => giveAccess(dbs, { ...request, roleKey: 'viewer' }),
      (dbs: typeof env) => changeAccess(dbs, { ...request, roleKey: 'viewer' }),
      (dbs: typeof env) => removeAccess(dbs, request),
    ]) {
      const { calls, env: dbs } = recording()
      await expect(change(dbs)).rejects.toMatchObject({ code: 'companies.not_found' })
      expect(calls).toEqual(['shard'])
    }
  })

  it('an access only on a unit of the branch that is turned off does not show them', async () => {
    const { company, tree, beaApi } = await example()
    const { userId } = await addMember(company, {
      name: 'Carla',
      roles: [
        { role: 'member', unitId: tree.sedeSur.id },
        { role: 'member', unitId: tree.oficinaNorte.id },
      ],
    })
    await env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?')
      .bind(tree.oficinaNorte.id)
      .run()

    for (const unitId of [tree.almacenNorte.id, tree.oficinaNorte.id])
      for (const ask of asks(beaApi, { userId, unitId }))
        await expectProblem(await ask(), NOT_FOUND)
  })

  it('@id:companies-721-5 nor is it said that they are leaving', async () => {
    const { company, tree, luis, beaApi } = await example()
    await setLeaving(company, luis.memberId)

    for (const ask of asks(beaApi, { userId: luis.userId, unitId: tree.almacenNorte.id }))
      await expectProblem(await ask(), NOT_FOUND)
  })

  it('@id:companies-721-6 nor that they are the owner, which an admin of the whole company is told', async () => {
    const { tree, owner, beaApi, rosaApi } = await example()
    const asked = { userId: owner.userId, unitId: tree.almacenNorte.id }

    for (const ask of asks(beaApi, asked)) await expectProblem(await ask(), NOT_FOUND)
    for (const ask of asks(rosaApi, asked)) await expectProblem(await ask(), OWNERS)
  })
})

describe('the accesses of someone the caller sees', () => {
  it('@id:companies-721-1 an admin of the branch gives another in it, and it is in the history', async () => {
    const { company, tree, marta, beaApi } = await example()
    const unitId = tree.oficinaNorte.id

    const given = await entryOf(beaApi.give(marta.userId, { unitId, roleKey: 'member' }))

    expect((await rolesOf(company, marta))[unitId]).toBe('member')
    expect((await accessEntries(company)).map(({ id }) => id)).toEqual([given])
  })

  it('@id:companies-721-3 an admin of the whole company gives one to anyone', async () => {
    const { company, tree, luis, rosaApi } = await example()

    await entryOf(rosaApi.give(luis.userId, { unitId: tree.almacenNorte.id, roleKey: 'member' }))

    expect(await rolesOf(company, luis)).toEqual({
      [tree.finanzas.id]: 'viewer',
      [tree.almacenNorte.id]: 'member',
    })
  })
})

describe('undoing a change of someone the caller no longer sees', () => {
  it('@id:companies-721-4 the only access they had in the branch comes back', async () => {
    const { company, tree, marta, beaApi } = await example()
    const unitId = tree.almacenNorte.id
    const before = await rolesOf(company, marta)
    const removed = await entryOf(beaApi.remove(marta.userId, unitId))
    // Out of her sight: by hand she can no longer give it back.
    await expectProblem(await beaApi.give(marta.userId, { unitId, roleKey: 'member' }), NOT_FOUND)

    expect((await beaApi.undo(removed)).status).toBe(200)

    expect(await rolesOf(company, marta)).toEqual(before)
    // And she sees her again.
    await entryOf(beaApi.change(marta.userId, { unitId, roleKey: 'viewer' }))
  })

  it('a change outside the branch says nothing of the person, not even that they are leaving', async () => {
    const { company, tree, luis, beaApi, ownerApi } = await example()
    const changed = await entryOf(
      ownerApi.change(luis.userId, { unitId: tree.finanzas.id, roleKey: 'member' }),
    )
    await setLeaving(company, luis.memberId)

    await expectProblem(await beaApi.undo(changed), NOT_FOUND)
  })
})
