import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import {
  type AccessPerson,
  addMember,
  ownCompany,
  seedNorthwind,
  unitsApi,
} from '../units.test-support'

// Ticket #73: GET /api/t/:slug/units/:id/move-preview?parentId=, what the move dialog says before moving: who loses
// the access (they reached the unit only through where it was) and who gains it (through the new place). Served
// like the move: only to whoever may move the unit there.

type Preview = { loses: AccessPerson[]; gains: AccessPerson[] }

const names = (people: readonly AccessPerson[]) => people.map((person) => person.name).sort()

async function northwindWithPeople() {
  const { owner, company } = await ownCompany()
  const tree = await seedNorthwind(company)
  const bea = await addMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    name: 'Bea',
  })
  await addMember(company, { roles: [{ role: 'member', unitId: tree.sedeSur.id }], name: 'Carla' })
  await addMember(company, {
    roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
    name: 'Dani',
  })
  await addMember(company, { roles: [{ role: 'admin' }], name: 'Rosa' })
  await addMember(company, {
    roles: [
      { role: 'viewer', unitId: tree.sedeNorte.id },
      { role: 'member', unitId: tree.sedeSur.id },
    ],
    name: 'Eva',
  })

  return { owner, company, tree, bea }
}

describe('GET /api/t/:slug/units/:id/move-preview', () => {
  it.fails('@id:companies-73-9 says who loses the access they had only through Sede Norte and who gains it in Sede Sur', async () => {
    const { owner, company, tree, bea } = await northwindWithPeople()

    const response = await unitsApi(owner.token, company.slug).preview(
      tree.almacenNorte.id,
      tree.sedeSur.id,
    )

    expect(response.status).toBe(200)
    const preview = await response.json<Preview>()
    expect(names(preview.loses)).toEqual(['Bea'])
    expect(names(preview.gains)).toEqual(['Carla'])
    expect(preview.loses[0]).toMatchObject({ memberId: bea.memberId, name: 'Bea', role: 'admin' })
    expect(preview.loses[0]).toHaveProperty('email')
    expect(preview.loses[0]).toHaveProperty('code')
    expect(preview.loses[0]).toHaveProperty('avatarKey')
  })

  it.fails('@id:companies-73-9 the whole company people, those on the unit and those in both places do not show', async () => {
    const { owner, company, tree } = await northwindWithPeople()

    const preview = await (
      await unitsApi(owner.token, company.slug).preview(tree.almacenNorte.id, tree.sedeSur.id)
    ).json<Preview>()

    for (const kept of ['Rosa', 'Dani', 'Eva', 'Ana']) {
      expect(names(preview.loses)).not.toContain(kept)
      expect(names(preview.gains)).not.toContain(kept)
    }
  })

  it.fails('@id:companies-73-9 the preview moves nothing', async () => {
    const { owner, company, tree } = await northwindWithPeople()
    const before = await shardUnits(company)

    const response = await unitsApi(owner.token, company.slug).preview(
      tree.almacenNorte.id,
      tree.sedeSur.id,
    )

    expect(response.status).toBe(200)
    expect(await shardUnits(company)).toEqual(before)
  })

  for (const role of ['member', 'viewer']) {
    it.fails(`@id:companies-73-17 a ${role} gets 403: what a move changes is an access`, async () => {
      const { company, tree } = await northwindWithPeople()
      const reader = await addMember(company, { roles: [{ role }] })

      await expectProblem(
        await unitsApi(reader.token, company.slug).preview(tree.almacenNorte.id, tree.sedeSur.id),
        { status: 403, code: 'companies.forbidden' },
      )
    })
  }

  it.fails('@id:companies-73-18 an admin of Sede Norte sees the preview inside Sede Norte, not out of it', async () => {
    const { company, tree } = await northwindWithPeople()
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    const inside = await unitsApi(branchAdmin.token, company.slug).preview(
      tree.almacenNorte.id,
      tree.oficinaNorte.id,
    )
    const outside = await unitsApi(branchAdmin.token, company.slug).preview(
      tree.almacenNorte.id,
      tree.sedeSur.id,
    )

    expect(inside.status).toBe(200)
    await expectProblem(outside, { status: 403, code: 'companies.forbidden' })
  })
})
