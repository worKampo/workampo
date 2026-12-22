import { describe, expect, it } from 'vitest'
import { fakeApi, problem } from '../../_shared/testing/_shared/fake-api'
import {
  createUnit,
  deactivateUnit,
  getDeactivatePreview,
  getMovePreview,
  getUnitAccess,
  listUnits,
  moveUnit,
  reactivateUnit,
  updateUnit,
} from './units.api'

const BASE = 'https://app.test/api/t/northwind/units'
const row = { id: 'u1', parentId: 'c1', name: 'Finanzas', kind: 'Equipo' }

describe('units api', () => {
  it('@id:companies-73-1 lists the units of a company', async () => {
    const answer = { items: [row], total: 1, counts: {}, kinds: [], scope: {} }
    const { client, sent } = fakeApi(() => Response.json(answer))

    expect(await listUnits(client, { slug: 'northwind' })).toEqual(answer)
    expect(sent[0]).toMatchObject({ method: 'GET', url: BASE })
  })

  it('@id:companies-73-3 creates a unit with a JSON body and the Idempotency-Key header', async () => {
    const { client, sent } = fakeApi(() => Response.json(row, { status: 201 }))
    const input = { parentId: 'c1', name: 'Finanzas', kind: 'Equipo' }
    const key = crypto.randomUUID()

    expect(await createUnit(client, { slug: 'northwind', input, idempotencyKey: key })).toEqual(row)
    expect(sent[0]).toMatchObject({ method: 'POST', url: BASE, body: input })
    expect(sent[0]?.headers.get('Idempotency-Key')).toBe(key)
  })

  it('@id:companies-73-3 a taken name fails with the unit_name_taken code', async () => {
    const { client } = fakeApi(() => problem({ status: 409, code: 'companies.unit_name_taken' }))

    const creating = createUnit(client, {
      slug: 'northwind',
      input: { parentId: 'c1', name: 'Finanzas', kind: 'Equipo' },
      idempotencyKey: crypto.randomUUID(),
    })

    await expect(creating).rejects.toMatchObject({ status: 409, code: 'companies.unit_name_taken' })
  })

  it('@id:companies-73-6 renames a unit with a PATCH of the changed field only', async () => {
    const { client, sent } = fakeApi(() => Response.json(row))

    await updateUnit(client, { slug: 'northwind', id: 'u1', input: { name: 'Tesorería' } })

    expect(sent[0]).toMatchObject({
      method: 'PATCH',
      url: `${BASE}/u1`,
      body: { name: 'Tesorería' },
    })
  })

  it('@id:companies-73-10 moves a unit under another', async () => {
    const { client, sent } = fakeApi(() => Response.json({}))

    await moveUnit(client, { slug: 'northwind', id: 'u1', parentId: 'u2', previewMark: 'm1' })

    expect(sent[0]).toMatchObject({
      method: 'POST',
      url: `${BASE}/u1/move`,
      body: { parentId: 'u2', previewMark: 'm1' },
    })
  })

  it('@id:companies-73-12 a move into its own branch fails with the unit_move_cycle code', async () => {
    const { client } = fakeApi(() => problem({ status: 409, code: 'companies.unit_move_cycle' }))

    await expect(
      moveUnit(client, { slug: 'northwind', id: 'u1', parentId: 'u3', previewMark: 'm1' }),
    ).rejects.toMatchObject({ status: 409, code: 'companies.unit_move_cycle' })
  })

  it('@id:companies-73-9 previews who loses and gains access with the destination as query', async () => {
    const answer = { loses: [], gains: [] }
    const { client, sent } = fakeApi(() => Response.json(answer))

    expect(await getMovePreview(client, { slug: 'northwind', id: 'u1', parentId: 'u2' })).toEqual(
      answer,
    )
    expect(sent[0]).toMatchObject({
      method: 'GET',
      url: `${BASE}/u1/move-preview?parentId=u2`,
    })
  })

  it('@id:companies-73-22 reads the accesses of a unit', async () => {
    const answer = { here: [], above: [] }
    const { client, sent } = fakeApi(() => Response.json(answer))

    expect(await getUnitAccess(client, { slug: 'northwind', id: 'u1' })).toEqual(answer)
    expect(sent[0]).toMatchObject({ method: 'GET', url: `${BASE}/u1/access` })
  })

  it('@id:companies-73-18 a unit I cannot manage fails with status 403', async () => {
    const { client } = fakeApi(() => problem({ status: 403, code: 'companies.forbidden' }))

    await expect(getUnitAccess(client, { slug: 'northwind', id: 'u1' })).rejects.toMatchObject({
      status: 403,
    })
  })

  it('@id:companies-73-13 previews how many units turn off and how many people lose their access', async () => {
    const answer = { units: 3, people: 1 }
    const { client, sent } = fakeApi(() => Response.json(answer))

    expect(await getDeactivatePreview(client, { slug: 'northwind', id: 'u1' })).toEqual(answer)
    expect(sent[0]).toMatchObject({ method: 'GET', url: `${BASE}/u1/deactivate-preview` })
  })

  it('@id:companies-586-2 deactivates a unit with a POST that carries the preview mark', async () => {
    const { client, sent } = fakeApi(() => Response.json({}))

    await deactivateUnit(client, { slug: 'northwind', id: 'u1', previewMark: 'm1' })

    expect(sent[0]).toMatchObject({
      method: 'POST',
      url: `${BASE}/u1/deactivate`,
      body: { previewMark: 'm1' },
    })
  })

  it('@id:companies-73-14 reactivates a unit with a POST and no body', async () => {
    const { client, sent } = fakeApi(() => Response.json({}))

    await reactivateUnit(client, { slug: 'northwind', id: 'u1' })

    expect(sent[0]).toMatchObject({ method: 'POST', url: `${BASE}/u1/reactivate` })
  })

  it('@id:companies-73-15 reactivating under a deactivated unit fails with the unit_inactive_parent code', async () => {
    const { client } = fakeApi(() =>
      problem({ status: 409, code: 'companies.unit_inactive_parent' }),
    )

    await expect(reactivateUnit(client, { slug: 'northwind', id: 'u2' })).rejects.toMatchObject({
      status: 409,
      code: 'companies.unit_inactive_parent',
    })
  })
})
