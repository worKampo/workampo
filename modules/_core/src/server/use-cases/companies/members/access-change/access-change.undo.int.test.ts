import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { unitNames } from '../../history/history.test-support'
import { allAccesses, membershipOf } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { accessEntries, accessesApi, entryOf, rolesOf } from './access-change.test-support'

// Ticket #413: what a change of an access leaves in the history, and undoing it with the common operation (#662).

const SUPERSEDED = { status: 409, code: 'companies.change_superseded' }

async function example() {
  const base = await northwindWithPeople()
  const { company, owner, bea, luis, marta } = base

  return {
    ...base,
    ownerId: owner.userId,
    owner: accessesApi(owner.token, company),
    asBea: accessesApi(bea.token, company),
    luisRoles: () => rolesOf(company, luis),
    martaRoles: () => rolesOf(company, marta),
  }
}

describe('a change of an access in the history', () => {
  it('@id:companies-413-6 each one leaves its entry, about the person and in the unit', async () => {
    const { company, tree, luis, owner, ownerId } = await example()
    const { userId } = luis
    const unitId = tree.almacenSur.id

    const ids = [
      await entryOf(owner.give(userId, { unitId, roleKey: 'member' })),
      await entryOf(owner.change(userId, { unitId, roleKey: 'admin' })),
      await entryOf(owner.remove(userId, unitId)),
    ]

    const entries = await accessEntries(company)
    expect(entries.map(({ id }) => id)).toEqual(ids)
    expect(entries.map(({ action }) => action)).toEqual([
      'core.members.access_given',
      'core.members.access_changed',
      'core.members.access_removed',
    ])
    for (const entry of entries) {
      expect(entry).toMatchObject({ actor_id: ownerId, target_id: userId, undoesId: null })
      expect(unitNames(entry)).toEqual({
        direct: ['Almacén Sur'],
        above: expect.arrayContaining(['Sede Sur']),
      })
    }
  })

  it('a refused change leaves none', async () => {
    const { company, tree, luis, owner } = await example()

    expect((await owner.remove(luis.userId, tree.finanzas.id)).status).toBe(409)

    expect(await accessEntries(company)).toEqual([])
  })

  it('the record of Historial does not offer to undo it', async () => {
    const { tree, luis, owner } = await example()
    const id = await entryOf(
      owner.give(luis.userId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
    )

    expect(await (await owner.record(id)).json()).toMatchObject({ canUndo: false })
  })
})

describe('undoing a change of an access', () => {
  it('@id:companies-413-8 a removed access is back with its role, and the history says it was undone', async () => {
    const { company, tree, marta, owner, martaRoles } = await example()
    const before = await martaRoles()
    const removed = await entryOf(owner.remove(marta.userId, tree.sedeSur.id))
    expect(await martaRoles()).toEqual({ [tree.almacenNorte.id]: 'member' })

    expect((await owner.undo(removed)).status).toBe(200)

    expect(await martaRoles()).toEqual(before)
    const [, undone] = await accessEntries(company)
    expect(undone).toMatchObject({
      action: 'core.members.access_removed',
      undoesId: removed,
      changes: [
        { field: 'role', before: null, after: 'member' },
        { field: 'unit', before: null, after: tree.sedeSur.id },
      ],
    })
  })

  it('@id:companies-413-8 a given access goes, and a changed one has its role again', async () => {
    const { tree, luis, owner, luisRoles } = await example()
    const { userId } = luis
    const before = await luisRoles()

    const given = await entryOf(owner.give(userId, { unitId: tree.sedeSur.id, roleKey: 'admin' }))
    expect((await owner.undo(given)).status).toBe(200)
    expect(await luisRoles()).toEqual(before)

    const changed = await entryOf(
      owner.change(userId, { unitId: tree.finanzas.id, roleKey: 'member' }),
    )
    expect((await owner.undo(changed)).status).toBe(200)
    expect(await luisRoles()).toEqual(before)
  })

  it('on the whole company the main role goes back too', async () => {
    const { company, luis, owner } = await example()
    const given = await entryOf(owner.give(luis.userId, { unitId: company.id, roleKey: 'admin' }))
    expect((await membershipOf(luis.memberId))?.main_role).toBe('admin')

    expect((await owner.undo(given)).status).toBe(200)

    expect((await membershipOf(luis.memberId))?.main_role).toBeNull()
  })

  it('a later change of that access, of any kind, leaves it as it is', async () => {
    const { company, tree, luis, owner } = await example()
    const { userId } = luis
    const unitId = tree.sedeSur.id
    const given = await entryOf(owner.give(userId, { unitId, roleKey: 'viewer' }))
    const removed = await entryOf(owner.remove(userId, unitId))
    await entryOf(owner.give(userId, { unitId, roleKey: 'viewer' }))
    const before = await allAccesses(company)

    // It has again the role the first one left, but that one is no longer the last.
    for (const id of [given, removed]) await expectProblem(await owner.undo(id), SUPERSEDED)

    expect(await allAccesses(company)).toEqual(before)
    expect(await accessEntries(company)).toHaveLength(3)
  })

  it('a change of another access of the same person does not get in the way', async () => {
    const { tree, luis, owner, luisRoles } = await example()
    const { userId } = luis
    const given = await entryOf(owner.give(userId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }))
    await entryOf(owner.give(userId, { unitId: tree.sedeNorte.id, roleKey: 'viewer' }))

    expect((await owner.undo(given)).status).toBe(200)

    expect(await luisRoles()).toEqual({
      [tree.finanzas.id]: 'viewer',
      [tree.sedeNorte.id]: 'viewer',
    })
  })

  it('is undone once', async () => {
    const { company, tree, luis, owner } = await example()
    const given = await entryOf(
      owner.give(luis.userId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
    )
    expect((await owner.undo(given)).status).toBe(200)

    await expectProblem(await owner.undo(given), SUPERSEDED)
    expect(await accessEntries(company)).toHaveLength(2)
  })

  it('asks for what the change asks: outside the branch 404, without managing people 403', async () => {
    const { company, tree, luis, marta, owner, asBea } = await example()
    const given = await entryOf(
      owner.give(luis.userId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
    )
    const before = await allAccesses(company)

    await expectProblem(await asBea.undo(given), { status: 404, code: 'companies.not_found' })
    await expectProblem(await accessesApi(marta.token, company).undo(given), {
      status: 403,
      code: 'companies.forbidden',
    })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('never takes the last access away, nor gives one back on a unit turned off since', async () => {
    const { company, tree, luis, marta, owner } = await example()
    const given = await entryOf(
      owner.give(luis.userId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
    )
    await entryOf(owner.remove(luis.userId, tree.finanzas.id))
    const removed = await entryOf(owner.remove(marta.userId, tree.almacenNorte.id))
    await env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?')
      .bind(tree.almacenNorte.id)
      .run()
    const before = await allAccesses(company)

    await expectProblem(await owner.undo(given), { status: 409, code: 'companies.last_access' })
    await expectProblem(await owner.undo(removed), SUPERSEDED)
    expect(await allAccesses(company)).toEqual(before)
  })
})
