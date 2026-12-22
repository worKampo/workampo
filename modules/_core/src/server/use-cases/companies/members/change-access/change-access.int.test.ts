import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { accessesOf, allAccesses, membershipOf, setLeaving } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { changeAccess } from './change-access.logic'

// Tickets #74 and #593: changeAccess, the role of a member's one access on a unit changed, for #413 to call. The
// same rules as giving, on the access's unit; then the copy of the main role in DB_GLOBAL, then the shard.

describe('changeAccess', () => {
  it('@id:companies-74-13 an admin of the root cannot change their own access, and nothing changes', async () => {
    const { company, rosa, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      changeAccess(env, {
        company: asRosa,
        memberId: rosa.memberId,
        unitId: company.id,
        roleKey: 'viewer',
      }),
    ).rejects.toMatchObject({ code: 'companies.access_own' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-74-14 an admin of the root cannot change the owner’s access, nor make anyone owner', async () => {
    const { company, tree, owner, marta, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      changeAccess(env, {
        company: asRosa,
        memberId: owner.memberId,
        unitId: company.id,
        roleKey: 'admin',
      }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })
    await expect(
      changeAccess(env, {
        company: asRosa,
        memberId: marta.memberId,
        unitId: tree.almacenNorte.id,
        roleKey: 'owner',
      }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })
    // Where Marta holds no access, the owner role asked for still speaks before «not found».
    await expect(
      changeAccess(env, {
        company: asRosa,
        memberId: marta.memberId,
        unitId: tree.oficinaNorte.id,
        roleKey: 'owner',
      }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-74-15 an admin of Sede Norte cannot change Marta’s access in Sede Sur: outside the branch', async () => {
    const { company, tree, marta, asBea } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      changeAccess(env, {
        company: asBea,
        memberId: marta.memberId,
        unitId: tree.sedeSur.id,
        roleKey: 'viewer',
      }),
    ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-74-15 the same admin changes Marta’s access in Almacén Norte', async () => {
    const { company, tree, marta, asBea } = await northwindWithPeople()

    await changeAccess(env, {
      company: asBea,
      memberId: marta.memberId,
      unitId: tree.almacenNorte.id,
      roleKey: 'viewer',
    })

    expect(
      (await accessesOf(company, marta.memberId)).map((row) => [row.unit_id, row.role_key]).sort(),
    ).toEqual(
      [
        [tree.almacenNorte.id, 'viewer'],
        [tree.sedeSur.id, 'member'],
      ].sort(),
    )
  })

  it('changing an access the member does not have on that unit is not found', async () => {
    const { company, tree, luis, asOwner } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      changeAccess(env, {
        company: asOwner,
        memberId: luis.memberId,
        unitId: tree.sedeNorte.id,
        roleKey: 'admin',
      }),
    ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-74-17 changing the access on the root changes the main role; below the root it stays', async () => {
    const { company, tree, rosa, luis, asOwner } = await northwindWithPeople()
    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()

    await changeAccess(env, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.finanzas.id,
      roleKey: 'admin',
    })
    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()

    await changeAccess(env, {
      company: asOwner,
      memberId: rosa.memberId,
      unitId: company.id,
      roleKey: 'viewer',
    })
    expect((await membershipOf(rosa.memberId))?.main_role).toBe('viewer')
  })

  it('changing an access of someone leaving is refused, and nothing is written for the cleanup to miss', async () => {
    const { company, tree, rosa, marta, asOwner, asBea } = await northwindWithPeople()
    await setLeaving(company, rosa.memberId)
    await setLeaving(company, marta.memberId)
    const before = await allAccesses(company)
    const rosaBefore = await membershipOf(rosa.memberId)

    await expect(
      changeAccess(env, {
        company: asOwner,
        memberId: rosa.memberId,
        unitId: company.id,
        roleKey: 'viewer',
      }),
    ).rejects.toMatchObject({ code: 'companies.member_leaving' })
    await expect(
      changeAccess(env, {
        company: asBea,
        memberId: marta.memberId,
        unitId: tree.almacenNorte.id,
        roleKey: 'viewer',
      }),
    ).rejects.toMatchObject({ code: 'companies.member_leaving' })
    expect(await allAccesses(company)).toEqual(before)
    expect(await membershipOf(rosa.memberId)).toEqual(rosaBefore)
  })
})
