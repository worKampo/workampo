import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { unitsApi } from '../../units/units.test-support'
import { northwindWithPeople } from '../members.northwind.test-support'
import {
  accessesOf,
  allAccesses,
  loadGiveAccess,
  loadRemoveAccess,
  membershipOf,
} from '../members.test-support'

// Ticket #74: removeAccess, a member's access on a unit taken away, for #413 to call. The same rules as giving,
// on the access's unit; then the copy of the main role in DB_GLOBAL first, then the shard. It counts from the
// member's next request.

describe('removeAccess', () => {
  it.fails('@id:companies-74-10 the admin of Sede Norte whose access is removed has lost it on the next request', async () => {
    const { company, tree, bea, asOwner } = await northwindWithPeople()
    const beaApi = unitsApi(bea.token, company.slug)
    expect((await beaApi.access(tree.almacenNorte.id)).status).toBe(200)
    const { removeAccess } = await loadRemoveAccess()

    await removeAccess(env, { company: asOwner, memberId: bea.memberId, unitId: tree.sedeNorte.id })

    // Her only access is gone: the company tells her she has none left.
    await expectProblem(await beaApi.access(tree.almacenNorte.id), {
      status: 403,
      code: 'companies.no_access',
    })
  })

  it.fails('@id:companies-74-13 an admin of the root cannot remove their own access, and nothing changes', async () => {
    const { company, rosa, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)
    const { removeAccess } = await loadRemoveAccess()

    await expect(
      removeAccess(env, { company: asRosa, memberId: rosa.memberId, unitId: company.id }),
    ).rejects.toMatchObject({ code: 'companies.access_own' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it.fails('@id:companies-74-14 an admin of the root cannot remove the owner’s access, and nothing changes', async () => {
    const { company, owner, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)
    const { removeAccess } = await loadRemoveAccess()

    await expect(
      removeAccess(env, { company: asRosa, memberId: owner.memberId, unitId: company.id }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })
    expect(await allAccesses(company)).toEqual(before)
    expect((await membershipOf(owner.memberId))?.main_role).toBe('owner')
  })

  it.fails('@id:companies-74-15 an admin of Sede Norte cannot remove Marta’s access in Sede Sur, and removes the one in Almacén Norte', async () => {
    const { company, tree, marta, asBea } = await northwindWithPeople()
    const before = await allAccesses(company)
    const { removeAccess } = await loadRemoveAccess()

    await expect(
      removeAccess(env, { company: asBea, memberId: marta.memberId, unitId: tree.sedeSur.id }),
    ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)

    await removeAccess(env, {
      company: asBea,
      memberId: marta.memberId,
      unitId: tree.almacenNorte.id,
    })
    expect((await accessesOf(company, marta.memberId)).map((row) => row.unit_id)).toEqual([
      tree.sedeSur.id,
    ])
  })

  it.fails('@id:companies-74-17 Luis given admin on the root and then losing it: the main role goes back to empty', async () => {
    const { tree, luis, asOwner } = await northwindWithPeople()
    const { giveAccess } = await loadGiveAccess()
    const { removeAccess } = await loadRemoveAccess()
    await giveAccess(env, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.root.id,
      roleKey: 'admin',
    })
    expect((await membershipOf(luis.memberId))?.main_role).toBe('admin')

    await removeAccess(env, { company: asOwner, memberId: luis.memberId, unitId: tree.root.id })

    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()
  })

  it.fails('@id:companies-74-17 removing an access below the root leaves the main role as it was', async () => {
    const { company, tree, marta, asOwner } = await northwindWithPeople()
    const { removeAccess } = await loadRemoveAccess()
    const { giveAccess } = await loadGiveAccess()
    await giveAccess(env, {
      company: asOwner,
      memberId: marta.memberId,
      unitId: company.id,
      roleKey: 'viewer',
    })

    await removeAccess(env, { company: asOwner, memberId: marta.memberId, unitId: tree.sedeSur.id })

    expect((await membershipOf(marta.memberId))?.main_role).toBe('viewer')
  })
})
