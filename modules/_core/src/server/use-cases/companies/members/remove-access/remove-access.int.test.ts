import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { unitsApi } from '../../units/units.test-support'
import { accessesOf, allAccesses, membershipOf, recording } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { giveAccess } from '../give-access/give-access.logic'
import { removeAccess } from './remove-access.logic'

// Tickets #74 and #593: removeAccess, a member's access on a unit taken away, for #413 to call. The same rules as
// giving, on the access's unit; then the copy of the main role in DB_GLOBAL first, then the shard. It counts from
// the member's next request.

describe('removeAccess', () => {
  it('@id:companies-74-10 the admin of Sede Norte whose access is removed has lost it on the next request', async () => {
    const { company, tree, bea, asOwner } = await northwindWithPeople()
    await giveAccess(env, {
      company: asOwner,
      memberId: bea.memberId,
      unitId: tree.finanzas.id,
      roleKey: 'viewer',
    })
    const beaApi = unitsApi(bea.token, company.slug)
    expect((await beaApi.access(tree.almacenNorte.id)).status).toBe(200)

    await removeAccess(env, { company: asOwner, memberId: bea.memberId, unitId: tree.sedeNorte.id })

    // She stays in the company as a viewer of Finanzas, who manages nobody.
    await expectProblem(await beaApi.access(tree.almacenNorte.id), {
      status: 403,
      code: 'companies.forbidden',
    })
  })

  it('@id:companies-413-4 the only access of a person is not removed, and nothing changes', async () => {
    const { company, tree, luis, asOwner } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      removeAccess(env, { company: asOwner, memberId: luis.memberId, unitId: tree.finanzas.id }),
    ).rejects.toMatchObject({ code: 'companies.last_access', status: 409 })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-413-4 an access on a unit that is off lets nobody in, so it does not count as another', async () => {
    const { company, tree, marta, asOwner } = await northwindWithPeople()
    await env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?')
      .bind(tree.sedeSur.id)
      .run()
    const before = await allAccesses(company)

    await expect(
      removeAccess(env, {
        company: asOwner,
        memberId: marta.memberId,
        unitId: tree.almacenNorte.id,
      }),
    ).rejects.toMatchObject({ code: 'companies.last_access' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-413-4 two removals at once leave the person one access, and their main role with it', async () => {
    const { company, tree, luis, asOwner } = await northwindWithPeople()
    const { memberId } = luis
    await giveAccess(env, { company: asOwner, memberId, unitId: company.id, roleKey: 'admin' })
    const { env: dbs } = recording(() =>
      removeAccess(env, { company: asOwner, memberId, unitId: tree.finanzas.id }),
    )

    await expect(
      removeAccess(dbs, { company: asOwner, memberId, unitId: company.id }),
    ).rejects.toMatchObject({ code: 'companies.last_access' })
    expect((await accessesOf(company, memberId)).map((row) => row.unit_id)).toEqual([company.id])
    expect((await membershipOf(memberId))?.main_role).toBe('admin')
  })

  it('@id:companies-74-13 an admin of the root cannot remove their own access, and nothing changes', async () => {
    const { company, rosa, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      removeAccess(env, { company: asRosa, memberId: rosa.memberId, unitId: company.id }),
    ).rejects.toMatchObject({ code: 'companies.access_own' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-74-14 an admin of the root cannot remove the owner’s access, and nothing changes', async () => {
    const { company, owner, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      removeAccess(env, { company: asRosa, memberId: owner.memberId, unitId: company.id }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })
    expect(await allAccesses(company)).toEqual(before)
    expect((await membershipOf(owner.memberId))?.main_role).toBe('owner')
  })

  it('@id:companies-74-15 an admin of Sede Norte cannot remove Marta’s access in Sede Sur, and removes the one in Almacén Norte', async () => {
    const { company, tree, marta, asBea } = await northwindWithPeople()
    const before = await allAccesses(company)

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

  it('@id:companies-74-17 Luis given admin on the root and then losing it: the main role goes back to empty', async () => {
    const { tree, luis, asOwner } = await northwindWithPeople()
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

  it('@id:companies-74-17 removing an access below the root leaves the main role as it was', async () => {
    const { company, tree, marta, asOwner } = await northwindWithPeople()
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
