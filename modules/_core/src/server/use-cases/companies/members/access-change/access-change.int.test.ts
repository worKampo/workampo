import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { accessesOf, allAccesses, membershipOf, recording } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { changeAccess } from '../change-access/change-access.logic'
import { giveAccess } from '../give-access/give-access.logic'
import { removeAccess } from '../remove-access/remove-access.logic'

// Ticket #593: what giving, changing and removing an access share. An admin of a branch manages accesses only
// inside it (74-3); each call reads the shard once (giving and changing also the membership in DB_GLOBAL, #594),
// counts the change once for the company's limit (#413) and writes the main role in DB_GLOBAL before the shard when
// the access is on the root.

describe('an admin of a branch and accesses', () => {
  it('@id:companies-74-3 an admin of Sede Norte gives, changes and removes accesses inside Sede Norte, and not in Sede Sur nor Finanzas', async () => {
    const { company, tree, luis, marta, asBea } = await northwindWithPeople()

    await giveAccess(env, {
      company: asBea,
      memberId: marta.memberId,
      unitId: tree.oficinaNorte.id,
      roleKey: 'member',
    })
    await changeAccess(env, {
      company: asBea,
      memberId: marta.memberId,
      unitId: tree.oficinaNorte.id,
      roleKey: 'viewer',
    })
    await removeAccess(env, {
      company: asBea,
      memberId: marta.memberId,
      unitId: tree.almacenNorte.id,
    })
    expect(
      (await accessesOf(company, marta.memberId)).map((row) => [row.unit_id, row.role_key]).sort(),
    ).toEqual(
      [
        [tree.sedeSur.id, 'member'],
        [tree.oficinaNorte.id, 'viewer'],
      ].sort(),
    )

    const before = await allAccesses(company)
    const outside = [
      () =>
        giveAccess(env, {
          company: asBea,
          memberId: marta.memberId,
          unitId: tree.finanzas.id,
          roleKey: 'viewer',
        }),
      () =>
        changeAccess(env, {
          company: asBea,
          memberId: luis.memberId,
          unitId: tree.finanzas.id,
          roleKey: 'member',
        }),
      () =>
        removeAccess(env, { company: asBea, memberId: luis.memberId, unitId: tree.finanzas.id }),
      () =>
        changeAccess(env, {
          company: asBea,
          memberId: marta.memberId,
          unitId: tree.sedeSur.id,
          roleKey: 'viewer',
        }),
      () =>
        removeAccess(env, { company: asBea, memberId: marta.memberId, unitId: tree.sedeSur.id }),
    ]
    for (const attempt of outside)
      await expect(attempt()).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('removing an access the member does not have on the unit is not found, inside the branch or outside it', async () => {
    const { company, tree, luis, asBea, asOwner } = await northwindWithPeople()
    const before = await allAccesses(company)

    for (const caller of [asBea, asOwner])
      await expect(
        removeAccess(env, { company: caller, memberId: luis.memberId, unitId: tree.sedeSur.id }),
      ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('a member of another company is not found', async () => {
    const northwind = await northwindWithPeople()
    const other = await northwindWithPeople()

    await expect(
      giveAccess(env, {
        company: northwind.asOwner,
        memberId: other.luis.memberId,
        unitId: northwind.tree.sedeNorte.id,
        roleKey: 'viewer',
      }),
    ).rejects.toMatchObject({ code: 'companies.not_found' })
    expect(await accessesOf(other.company, other.luis.memberId)).toHaveLength(1)
  })

  it('a role the shard does not know is not held', async () => {
    const { company, tree, luis, asOwner } = await northwindWithPeople()
    const before = await allAccesses(company)

    await expect(
      giveAccess(env, {
        company: asOwner,
        memberId: luis.memberId,
        unitId: tree.sedeNorte.id,
        roleKey: 'auditor',
      }),
    ).rejects.toMatchObject({ code: 'companies.role_not_held' })
    expect(await allAccesses(company)).toEqual(before)
  })
})

describe('a change that meets another one between its read and its write', () => {
  it('a change of an access removed meanwhile does not give it back: it is not found', async () => {
    const { company, tree, marta, asOwner } = await northwindWithPeople()
    const unit = { company: asOwner, memberId: marta.memberId, unitId: tree.almacenNorte.id }
    const { env: dbs } = recording(() => removeAccess(env, unit))

    await expect(changeAccess(dbs, { ...unit, roleKey: 'admin' })).rejects.toMatchObject({
      code: 'companies.not_found',
    })
    expect((await accessesOf(company, marta.memberId)).map((row) => row.unit_id)).not.toContain(
      tree.almacenNorte.id,
    )
  })

  it('a removal whose access was given again meanwhile reads it once more and removes the new one', async () => {
    const { company, tree, marta, asOwner } = await northwindWithPeople()
    const unit = { company: asOwner, memberId: marta.memberId, unitId: tree.almacenNorte.id }
    const { calls, env: dbs } = recording(async () => {
      await removeAccess(env, unit)
      await giveAccess(env, { ...unit, roleKey: 'admin' })
    })

    await removeAccess(dbs, unit)
    expect(calls).toEqual(['shard', 'global', 'shard', 'shard', 'shard'])
    expect((await accessesOf(company, marta.memberId)).map((row) => row.unit_id)).not.toContain(
      tree.almacenNorte.id,
    )
  })
})

describe('the calls and the order between the two databases', () => {
  it('on the root: the reads, the count for the limit, the main role in DB_GLOBAL, then the shard write', async () => {
    const { company, luis, asOwner } = await northwindWithPeople()

    const runs: [(dbs: typeof env) => Promise<unknown>, string[]][] = [
      [
        (dbs) =>
          giveAccess(dbs, {
            company: asOwner,
            memberId: luis.memberId,
            unitId: company.id,
            roleKey: 'viewer',
          }),
        ['shard', 'global', 'global', 'global', 'shard'],
      ],
      [
        (dbs) =>
          changeAccess(dbs, {
            company: asOwner,
            memberId: luis.memberId,
            unitId: company.id,
            roleKey: 'admin',
          }),
        ['shard', 'global', 'global', 'global', 'shard'],
      ],
      [
        (dbs) =>
          removeAccess(dbs, { company: asOwner, memberId: luis.memberId, unitId: company.id }),
        ['shard', 'global', 'global', 'shard'],
      ],
    ]
    for (const [run, expected] of runs) {
      const { calls, env: dbs } = recording()
      await run(dbs)
      expect(calls).toEqual(expected)
    }
    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()
  })

  it('below the root: the reads, the count for the limit and the shard write', async () => {
    const { tree, luis, asOwner } = await northwindWithPeople()
    const { calls, env: dbs } = recording()

    await giveAccess(dbs, {
      company: asOwner,
      memberId: luis.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'admin',
    })

    expect(calls).toEqual(['shard', 'global', 'global', 'shard'])
  })

  it('a refused change reads once and writes nothing', async () => {
    const { company, rosa, asRosa } = await northwindWithPeople()
    const { calls, env: dbs } = recording()

    await expect(
      removeAccess(dbs, { company: asRosa, memberId: rosa.memberId, unitId: company.id }),
    ).rejects.toMatchObject({ code: 'companies.access_own' })

    expect(calls).toEqual(['shard'])
  })
})
