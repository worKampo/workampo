import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../../units/units.shard.test-support'
import { unitEntries } from '../history.test-support'
import { historyPage } from '../list-history/list-history.test-support'
import {
  caller,
  change,
  example,
  type Item,
  record,
  SUPERSEDED,
  save,
  stored,
  undo,
  undone,
  unitOf,
} from './undo-change.test-support'

// Ticket #662: `POST /api/t/:slug/history/:id/undo`, the id of the change in a save and what the reads say.

describe('undoing a change', () => {
  it('@id:companies-662-1 puts the name back, in an entry of its own that points to the one it undid', async () => {
    const { company, tree, asLuis } = await example()
    const { id } = tree.almacenSur
    const renamed = await change(asLuis, { id, name: 'Almacén Nrote ñ 🌱' })

    const undoId = await undone(asLuis, renamed)

    expect((await unitOf(company, id)).name).toBe('Almacén Sur')
    expect(await unitEntries(company)).toHaveLength(2)
    const entry = await stored(company, undoId)
    expect(entry).toMatchObject({ action: 'core.units.renamed', undoes_id: renamed })
    expect(entry.changes).toMatchObject([
      { field: 'name', before: 'Almacén Nrote ñ 🌱', after: 'Almacén Sur' },
    ])
    expect((await stored(company, renamed)).undoes_id).toBeNull()
  })

  it('puts the type back', async () => {
    const { company, tree, asLuis } = await example()
    const { id } = tree.finanzas
    await change(asLuis, { id, kind: 'Zona' })
    const changed = await change(asLuis, { id, kind: 'Pasillo' })

    const undoId = await undone(asLuis, changed)

    expect((await unitOf(company, id)).kind).toBe('Zona')
    expect(await stored(company, undoId)).toMatchObject({
      action: 'core.units.kind_changed',
      undoes_id: changed,
    })
  })

  it('puts back a name that only differed in its capitals', async () => {
    const { company, tree, asLuis } = await example()
    const { id } = tree.almacenSur
    const renamed = await change(asLuis, { id, name: 'ALMACÉN SUR' })

    await undone(asLuis, renamed)

    expect((await unitOf(company, id)).name).toBe('Almacén Sur')
  })

  it("@id:companies-662-2 undoes another person's change, as made by who undoes it", async () => {
    const { company, tree, ana, asLuis, owner, luis } = await example()
    const { id } = tree.oficinaNorte
    const renamed = await change(asLuis, { id, name: 'Oficina Centro' })

    const undoId = await undone(ana, renamed)

    expect((await unitOf(company, id)).name).toBe('Oficina Norte')
    expect((await stored(company, undoId)).actor_id).toBe(owner.userId)
    const undoes = {
      id: renamed,
      actor: { type: 'person', userId: luis.userId, name: 'Luis', state: 'member' },
    }
    expect((await record(ana, undoId)).undoes).toEqual(undoes)
    expect((await record(ana, renamed)).undoes).toBeNull()
    const list = (await historyPage(caller(ana))).items as Item[]
    expect(list.find((item) => item.id === undoId)?.undoes).toEqual(undoes)
    expect(list.find((item) => item.id === renamed)?.undoes).toBeNull()
    expect((await record(ana, renamed)).canUndo).toBe(false)
  })

  it('@id:companies-662-3 only the last change of a datum can be undone, not of another datum', async () => {
    const { company, tree, ana, asLuis } = await example()
    const { id } = tree.almacenSur
    const first = await change(asLuis, { id, name: 'Almacén Centro' })
    const kind = await change(asLuis, { id, kind: 'Zona' })
    expect((await record(ana, first)).canUndo).toBe(true)

    const second = await change(ana, { id, name: 'Almacén Este' })

    expect((await record(ana, first)).canUndo).toBe(false)
    expect((await record(ana, second)).canUndo).toBe(true)
    // The later rename does not touch the type.
    expect((await record(ana, kind)).canUndo).toBe(true)
    await expectProblem(await undo(ana, first), SUPERSEDED)
    expect((await unitOf(company, id)).name).toBe('Almacén Este')
    await undone(ana, kind)
    expect(await unitOf(company, id)).toMatchObject({ name: 'Almacén Este' })
  })

  it('@id:companies-662-4 refuses a change made after it was read, and writes nothing', async () => {
    const { company, tree, ana, asLuis } = await example()
    const { id } = tree.almacenSur
    const first = await change(asLuis, { id, name: 'Almacén Centro' })
    expect((await record(ana, first)).canUndo).toBe(true)
    await change(asLuis, { id, name: 'Almacén Este' })
    const before = { units: await shardUnits(company), entries: await unitEntries(company) }

    await expectProblem(await undo(ana, first), SUPERSEDED)

    expect(await shardUnits(company)).toEqual(before.units)
    expect(await unitEntries(company)).toEqual(before.entries)
  })

  it('@id:companies-662-4 a value that came back by hand does not revive the older changes', async () => {
    const { company, tree, asLuis } = await example()
    const { id } = tree.almacenSur
    const first = await change(asLuis, { id, name: 'Almacén B' })
    const second = await change(asLuis, { id, name: 'Almacén Sur' })
    const third = await change(asLuis, { id, name: 'Almacén B' })

    await expectProblem(await undo(asLuis, first), SUPERSEDED)
    await expectProblem(await undo(asLuis, second), SUPERSEDED)
    await undone(asLuis, third)

    expect((await unitOf(company, id)).name).toBe('Almacén Sur')
  })

  // An entry is dated before it is written, so two saves at once may be stored in the other order than their dates.
  it.each([
    ['later than the last one', '2999-01-01T00:00:00.000Z'],
    ['the same as the last one', undefined],
  ])(
    'goes by the order of the writes: an older change dated %s is still refused',
    async (_, date) => {
      const { company, tree, asLuis } = await example()
      const { id } = tree.almacenSur
      const first = await change(asLuis, { id, name: 'Almacén B' })
      await change(asLuis, { id, name: 'Almacén C' })
      const last = await change(asLuis, { id, name: 'Almacén B' })
      const { created_at: lastDate } = await stored(company, last)
      await env.DB_SHARD_1.prepare('UPDATE core_audit_events SET created_at = ? WHERE id = ?')
        .bind(date ?? lastDate, first)
        .run()

      expect((await record(asLuis, first)).canUndo).toBe(false)
      await expectProblem(await undo(asLuis, first), SUPERSEDED)
      expect((await record(asLuis, last)).canUndo).toBe(true)
      await undone(asLuis, last)

      expect((await unitOf(company, id)).name).toBe('Almacén C')
    },
  )

  it('refuses the last change when the unit no longer holds what it left', async () => {
    const { company, tree, asLuis } = await example()
    const { id } = tree.almacenSur
    const renamed = await change(asLuis, { id, name: 'Almacén Centro' })
    const retyped = await change(asLuis, { id, kind: 'Zona' })
    await env.DB_SHARD_1.prepare(
      "UPDATE core_units SET name = 'Almacén Este', kind = 'Nave' WHERE id = ?",
    )
      .bind(id)
      .run()

    for (const last of [renamed, retyped]) {
      expect((await record(asLuis, last)).canUndo).toBe(false)
      await expectProblem(await undo(asLuis, last), SUPERSEDED)
    }

    expect(await unitOf(company, id)).toMatchObject({ name: 'Almacén Este', kind: 'Nave' })
    expect(await unitEntries(company)).toHaveLength(2)
  })

  it('@id:companies-662-4 two undos of the same change at once: one does it, the other gets 409', async () => {
    const { company, tree, ana, asLuis } = await example()
    const { id } = tree.almacenSur
    const renamed = await change(asLuis, { id, name: 'Almacén Centro' })

    const answers = await Promise.all([undo(ana, renamed), undo(asLuis, renamed)])

    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
    const refused = answers.find((answer) => answer.status === 409) as Response
    await expectProblem(refused, SUPERSEDED)
    expect((await unitOf(company, id)).name).toBe('Almacén Sur')
    expect(await unitEntries(company)).toHaveLength(2)
  })

  it('@id:companies-662-5 an undo can be undone, and then the first change cannot be undone again', async () => {
    const { company, tree, asLuis } = await example()
    const { id } = tree.almacenSur
    const renamed = await change(asLuis, { id, name: 'Almacén Centro' })
    const undoId = await undone(asLuis, renamed)
    expect((await record(asLuis, undoId)).canUndo).toBe(true)

    const redoId = await undone(asLuis, undoId)

    expect((await unitOf(company, id)).name).toBe('Almacén Centro')
    expect((await stored(company, redoId)).undoes_id).toBe(undoId)
    expect((await record(asLuis, undoId)).canUndo).toBe(false)
    await expectProblem(await undo(asLuis, renamed), SUPERSEDED)
  })
})

describe('the changes a save answers', () => {
  it('one entry for one field, two for both and none when nothing changes', async () => {
    const { company, tree, asLuis } = await example()
    const { id } = tree.almacenSur

    const one = await save(asLuis, { id, name: 'Almacén Centro' })
    const both = await save(asLuis, { id, name: 'Almacén Este', kind: 'Zona' })
    const none = await save(asLuis, { id, name: 'Almacén Este', kind: 'Zona' })

    expect(one).toMatchObject({ id, name: 'Almacén Centro' })
    expect(one.changes.map((entry) => entry.action)).toEqual(['core.units.renamed'])
    expect(both.changes.map((entry) => entry.action).sort()).toEqual([
      'core.units.kind_changed',
      'core.units.renamed',
    ])
    expect(none.changes).toEqual([])
    const written = (await unitEntries(company)).map(({ id, action }) => ({ id, action }))
    expect([...one.changes, ...both.changes]).toHaveLength(written.length)
    expect([...one.changes, ...both.changes]).toEqual(expect.arrayContaining(written))
  })
})
