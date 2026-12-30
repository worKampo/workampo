import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember } from '../../units/units.test-support'
import { accessesOf, allAccesses, membershipOf, setLeaving } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { changeAccess } from '../change-access/change-access.logic'
import { giveAccess } from './give-access.logic'

// Tickets #74 and #593: giveAccess, an access (role on a unit) given to a member, for #413 to call. The rules of
// the domain first (not one's own, never the owner's nor the owner role, only inside the caller's branch, only a
// role the caller holds there), then the copy of the main role in DB_GLOBAL, then the shard. One access per person
// and unit: giving another role on a unit where the member has one changes it.

describe('giveAccess', () => {
  it('@id:companies-74-11 a member of Sede Norte given admin there keeps one access in Sede Norte, now admin', async () => {
    const { company, tree, asOwner } = await northwindWithPeople()
    // «Ana» of the example: member in Sede Norte, with an access in Sede Sur as well.
    const ana = await addMember(company, {
      name: 'Ana Norte',
      roles: [
        { role: 'member', unitId: tree.sedeNorte.id },
        { role: 'viewer', unitId: tree.sedeSur.id },
      ],
    })

    await giveAccess(env, {
      company: asOwner,
      memberId: ana.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'admin',
    })

    const accesses = await accessesOf(company, ana.memberId)
    expect(
      accesses.filter((row) => row.unit_id === tree.sedeNorte.id).map((row) => row.role_key),
    ).toEqual(['admin'])
    expect(
      accesses.filter((row) => row.unit_id === tree.sedeSur.id).map((row) => row.role_key),
    ).toEqual(['viewer'])
  })

  it('@id:companies-74-11 accesses in other units are one more each', async () => {
    const { company, tree, asOwner, luis } = await northwindWithPeople()

    await giveAccess(env, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'member',
    })
    await giveAccess(env, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.almacenSur.id,
      roleKey: 'admin',
    })

    expect(
      (await accessesOf(company, luis.memberId)).map((row) => [row.unit_id, row.role_key]).sort(),
    ).toEqual(
      [
        [tree.finanzas.id, 'viewer'],
        [tree.sedeNorte.id, 'member'],
        [tree.almacenSur.id, 'admin'],
      ].sort(),
    )
  })

  it('@id:companies-74-13 an admin of the root cannot give themselves an access, and nothing changes', async () => {
    const { company, tree, rosa, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      giveAccess(env, {
        company: asRosa,
        memberId: rosa.memberId,
        unitId: tree.sedeNorte.id,
        roleKey: 'member',
      }),
    ).rejects.toMatchObject({ code: 'companies.access_own' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-74-14 an admin of the root cannot give the owner another access, nor anyone the owner role', async () => {
    const { company, tree, owner, luis, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      giveAccess(env, {
        company: asRosa,
        memberId: owner.memberId,
        unitId: tree.sedeNorte.id,
        roleKey: 'viewer',
      }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })
    for (const unitId of [company.id, tree.sedeNorte.id])
      await expect(
        giveAccess(env, { company: asRosa, memberId: luis.memberId, unitId, roleKey: 'owner' }),
      ).rejects.toMatchObject({ code: 'companies.access_owner' })
    expect(await allAccesses(company)).toEqual(before)
    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()
  })

  it('@id:companies-74-16 an admin of Sede Norte gives admin, member or viewer in Sede Norte or inside it', async () => {
    const { company, tree, asBea } = await northwindWithPeople()
    const grants = [
      { unitId: tree.sedeNorte.id, roleKey: 'admin' },
      { unitId: tree.almacenNorte.id, roleKey: 'member' },
      { unitId: tree.oficinaNorte.id, roleKey: 'viewer' },
    ]
    const luisNorte = await addMember(company, {
      name: 'Luis Norte',
      roles: [
        { role: 'viewer', unitId: tree.finanzas.id },
        { role: 'viewer', unitId: tree.almacenNorte.id },
      ],
    })

    for (const grant of grants)
      await giveAccess(env, { company: asBea, memberId: luisNorte.memberId, ...grant })

    const given = (await accessesOf(company, luisNorte.memberId)).map((row) => [
      row.unit_id,
      row.role_key,
    ])
    for (const grant of grants) expect(given).toContainEqual([grant.unitId, grant.roleKey])
  })

  it('@id:companies-74-3 an admin of Sede Norte cannot give an access in Sede Sur or on the root: outside the branch', async () => {
    const { company, tree, marta, asBea } = await northwindWithPeople()
    const before = await allAccesses(company)

    for (const unitId of [tree.sedeSur.id, tree.finanzas.id, company.id])
      await expect(
        giveAccess(env, { company: asBea, memberId: marta.memberId, unitId, roleKey: 'viewer' }),
      ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('a unit of another company, or one that does not exist, is not found', async () => {
    const { company, luis, asOwner } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      giveAccess(env, {
        company: asOwner,
        memberId: luis.memberId,
        unitId: crypto.randomUUID(),
        roleKey: 'viewer',
      }),
    ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-74-17 Luis, viewer in Finanzas with no main role, given admin on the root: the main role is admin', async () => {
    const { tree, luis, asOwner } = await northwindWithPeople()
    expect(await membershipOf(luis.memberId)).toMatchObject({ status: 'active', main_role: null })

    await giveAccess(env, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.root.id,
      roleKey: 'admin',
    })

    expect(await membershipOf(luis.memberId)).toMatchObject({
      status: 'active',
      main_role: 'admin',
    })
  })

  it('@id:companies-74-17 an access given below the root leaves the main role as it was', async () => {
    const { tree, luis, asOwner } = await northwindWithPeople()

    await giveAccess(env, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'admin',
    })

    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()
  })

  it('giving an access to someone leaving is refused, and nothing is written for the cleanup to miss', async () => {
    const { company, tree, luis, marta, asOwner, asBea } = await northwindWithPeople()
    await setLeaving(company, luis.memberId)
    await setLeaving(company, marta.memberId)
    const before = await allAccesses(company)

    for (const [caller, { memberId }, unitId, roleKey] of [
      [asOwner, luis, tree.sedeNorte.id, 'viewer'],
      [asOwner, luis, tree.root.id, 'admin'],
      [asBea, marta, tree.oficinaNorte.id, 'member'],
      // Outside her branch too: she sees Marta (#721).
      [asBea, marta, tree.sedeSur.id, 'viewer'],
    ] as const)
      await expect(
        giveAccess(env, { company: caller, memberId, unitId, roleKey }),
      ).rejects.toMatchObject({ code: 'companies.member_leaving' })
    expect(await allAccesses(company)).toEqual(before)
    expect(await membershipOf(luis.memberId)).toMatchObject({ status: 'leaving', main_role: null })
  })

  it('giving or changing an access while only DB_GLOBAL says leaving is refused: the shard write was late or failed', async () => {
    const { company, tree, marta, asOwner } = await northwindWithPeople()
    await env.DB_GLOBAL.prepare(
      "UPDATE core_user_membership SET status = 'leaving', updated_at = ? WHERE id = ?",
    )
      .bind(new Date().toISOString(), marta.memberId)
      .run()
    const before = await allAccesses(company)
    const since = await membershipOf(marta.memberId)

    await expect(
      giveAccess(env, {
        company: asOwner,
        memberId: marta.memberId,
        unitId: tree.root.id,
        roleKey: 'admin',
      }),
    ).rejects.toMatchObject({ code: 'companies.member_leaving' })
    await expect(
      changeAccess(env, {
        company: asOwner,
        memberId: marta.memberId,
        unitId: tree.almacenNorte.id,
        roleKey: 'admin',
      }),
    ).rejects.toMatchObject({ code: 'companies.member_leaving' })
    expect(await allAccesses(company)).toEqual(before)
    expect(await membershipOf(marta.memberId)).toEqual(since)
  })
})
