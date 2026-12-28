import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { accessEntries, entryOf } from '../../members/access-change/access-change.test-support'
import { switchUnitOff } from '../_shared/invitation-links.test-support'
import { accept, addAccess, age, readInvitation } from '../_shared/invitations-api.test-support'
import { example } from './invitation-access-change.test-support'

// Ticket #692: undoing a change of an access of an invitation with the common operation (#662).

const SUPERSEDED = { status: 409, code: 'companies.change_superseded' }

describe('undoing a change of an access of an invitation', () => {
  it('@id:companies-692-2 a removed access is back with its role, the link is the same, and the history says it was undone', async () => {
    const { company, tree, owner, id, roles, invitation, asOwnerToken } = await example()
    await addAccess(company, { id, roleKey: 'viewer', unitId: tree.finanzas.id })
    const before = await roles()
    const removed = await entryOf(owner.remove(id, tree.finanzas.id))
    expect(await roles()).toEqual({ [tree.almacenNorte.id]: 'member' })

    expect((await owner.undo(removed)).status).toBe(200)

    expect(await roles()).toEqual(before)
    expect((await readInvitation(asOwnerToken, id)).link).toBe(invitation.link)
    const [, undone] = await accessEntries(company)
    expect(undone).toMatchObject({
      action: 'core.members.access_removed',
      target_id: id,
      undoesId: removed,
      changes: [
        { field: 'role', before: null, after: 'viewer' },
        { field: 'unit', before: null, after: tree.finanzas.id },
      ],
    })
  })

  it('a given access goes, and a changed one has its role again', async () => {
    const { tree, owner, id, roles } = await example()
    const before = await roles()

    const given = await entryOf(owner.give(id, { unitId: tree.sedeSur.id, roleKey: 'admin' }))
    expect((await owner.undo(given)).status).toBe(200)
    expect(await roles()).toEqual(before)

    const changed = await entryOf(
      owner.change(id, { unitId: tree.almacenNorte.id, roleKey: 'viewer' }),
    )
    expect((await owner.undo(changed)).status).toBe(200)
    expect(await roles()).toEqual(before)
  })

  it('a later change of that access, or having undone it already, leaves it as it is', async () => {
    const { company, tree, owner, id, roles } = await example()
    const unitId = tree.sedeSur.id
    const given = await entryOf(owner.give(id, { unitId, roleKey: 'viewer' }))
    const removed = await entryOf(owner.remove(id, unitId))
    const again = await entryOf(owner.give(id, { unitId, roleKey: 'viewer' }))
    const before = await roles()

    for (const past of [given, removed]) await expectProblem(await owner.undo(past), SUPERSEDED)
    expect(await roles()).toEqual(before)

    expect((await owner.undo(again)).status).toBe(200)
    await expectProblem(await owner.undo(again), SUPERSEDED)
    expect(await accessEntries(company)).toHaveLength(4)
  })

  it('@id:companies-692-6 once it is expired or accepted, nothing is undone', async () => {
    const { company, tree, luis, owner, id, roles } = await example()
    const given = await entryOf(owner.give(id, { unitId: tree.sedeSur.id, roleKey: 'viewer' }))
    const before = await roles()

    await age(company, { id, days: 8 })
    await expectProblem(await owner.undo(given), SUPERSEDED)
    await accept(company, { id, userId: luis.userId })
    await expectProblem(await owner.undo(given), SUPERSEDED)

    expect(await roles()).toEqual(before)
  })

  it('asks for what the change asks: outside the branch 404, without managing people 403', async () => {
    const { tree, owner, asBea, asLuis, id, roles } = await example()
    const given = await entryOf(owner.give(id, { unitId: tree.sedeSur.id, roleKey: 'viewer' }))
    const before = await roles()

    await expectProblem(await asBea.undo(given), { status: 404, code: 'companies.not_found' })
    await expectProblem(await asLuis.undo(given), { status: 403, code: 'companies.forbidden' })
    expect(await roles()).toEqual(before)
  })

  it('who removed the only access they saw brings it back', async () => {
    const { company, tree, asBea, id, roles } = await example()
    await addAccess(company, { id, roleKey: 'viewer', unitId: tree.finanzas.id })
    const before = await roles()
    const removed = await entryOf(asBea.remove(id, tree.almacenNorte.id))
    expect((await asBea.read(id)).status).toBe(404)

    expect((await asBea.undo(removed)).status).toBe(200)

    expect(await roles()).toEqual(before)
  })

  it('never takes the last access away, nor gives one back on a unit turned off since', async () => {
    const { tree, owner, id, roles } = await example()
    const given = await entryOf(owner.give(id, { unitId: tree.sedeSur.id, roleKey: 'viewer' }))
    const removed = await entryOf(owner.remove(id, tree.almacenNorte.id))
    await switchUnitOff(tree.almacenNorte.id)
    const before = await roles()

    await expectProblem(await owner.undo(given), {
      status: 409,
      code: 'companies.invitation_last_access',
    })
    await expectProblem(await owner.undo(removed), SUPERSEDED)
    expect(await roles()).toEqual(before)
  })
})
