import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember } from '../../units/units.test-support'
import { northwindWithPeople } from '../members.northwind.test-support'
import { accessesOf, allAccesses, loadGiveAccess, membershipOf } from '../members.test-support'

// Ticket #74: giveAccess, an access (role on a unit) given to a member, for #413 to call. The rules of the domain
// first (not one's own, never the owner's nor the owner role, only inside the caller's branch, only a role the
// caller holds there), then the copy of the main role in DB_GLOBAL, then the shard. One access per person and
// unit: giving another role on a unit where the member has one changes it.

describe('giveAccess', () => {
  it.fails('@id:companies-74-11 a member of Sede Norte given admin there keeps one access in Sede Norte, now admin', async () => {
    const { company, tree, asOwner } = await northwindWithPeople()
    // «Ana» of the example: member in Sede Norte, with an access in Sede Sur as well.
    const ana = await addMember(company, {
      name: 'Ana Norte',
      roles: [
        { role: 'member', unitId: tree.sedeNorte.id },
        { role: 'viewer', unitId: tree.sedeSur.id },
      ],
    })
    const { giveAccess } = await loadGiveAccess()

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

  it.fails('@id:companies-74-11 accesses in other units are one more each', async () => {
    const { company, tree, asOwner, luis } = await northwindWithPeople()
    const { giveAccess } = await loadGiveAccess()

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

  it.fails('@id:companies-74-13 an admin of the root cannot give themselves an access, and nothing changes', async () => {
    const { company, tree, rosa, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)
    const { giveAccess } = await loadGiveAccess()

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

  it.fails('@id:companies-74-14 an admin of the root cannot give the owner another access, nor anyone the owner role', async () => {
    const { company, tree, owner, luis, asRosa } = await northwindWithPeople()
    const before = await allAccesses(company)
    const { giveAccess } = await loadGiveAccess()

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

  it.fails('@id:companies-74-16 an admin of Sede Norte gives admin, member or viewer in Sede Norte or inside it', async () => {
    const { company, tree, asBea } = await northwindWithPeople()
    const { giveAccess } = await loadGiveAccess()
    const grants = [
      { unitId: tree.sedeNorte.id, roleKey: 'admin' },
      { unitId: tree.almacenNorte.id, roleKey: 'member' },
      { unitId: tree.oficinaNorte.id, roleKey: 'viewer' },
    ]
    const luisNorte = await addMember(company, {
      name: 'Luis Norte',
      roles: [{ role: 'viewer', unitId: tree.finanzas.id }],
    })

    for (const grant of grants)
      await giveAccess(env, { company: asBea, memberId: luisNorte.memberId, ...grant })

    const given = (await accessesOf(company, luisNorte.memberId)).map((row) => [
      row.unit_id,
      row.role_key,
    ])
    for (const grant of grants) expect(given).toContainEqual([grant.unitId, grant.roleKey])
  })

  it.fails('@id:companies-74-15 an admin of Sede Norte cannot give an access in Sede Sur or on the root: outside the branch', async () => {
    const { company, tree, luis, asBea } = await northwindWithPeople()
    const before = await allAccesses(company)
    const { giveAccess } = await loadGiveAccess()

    for (const unitId of [tree.sedeSur.id, tree.finanzas.id, company.id])
      await expect(
        giveAccess(env, { company: asBea, memberId: luis.memberId, unitId, roleKey: 'viewer' }),
      ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it.fails('@id:companies-74-16 a unit of another company, or one that does not exist, is not found', async () => {
    const { company, luis, asOwner } = await northwindWithPeople()
    const before = await allAccesses(company)
    const { giveAccess } = await loadGiveAccess()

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

  it.fails('@id:companies-74-17 Luis, viewer in Finanzas with no main role, given admin on the root: the main role is admin', async () => {
    const { tree, luis, asOwner } = await northwindWithPeople()
    expect(await membershipOf(luis.memberId)).toMatchObject({ status: 'active', main_role: null })
    const { giveAccess } = await loadGiveAccess()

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

  it.fails('@id:companies-74-17 an access given below the root leaves the main role as it was', async () => {
    const { tree, luis, asOwner } = await northwindWithPeople()
    const { giveAccess } = await loadGiveAccess()

    await giveAccess(env, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'admin',
    })

    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()
  })
})
