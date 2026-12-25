import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import {
  HISTORY,
  INVALID_NAMES,
  INVALID_STATES,
  listed,
  namesOf,
  newKey,
  northwindViews,
  refusalOf,
  savedView,
  stateOf,
} from '../views.test-support'

// Ticket #356, E3: PATCH /api/t/:slug/views/:id saves the changes of a view, its name, or both.

const TAKEN = { status: 409, code: 'companies.view_name_taken' }
const NOT_FOUND = { status: 404, code: 'companies.view_not_found' }

async function withTwoViews() {
  const { api } = await northwindViews()
  const view = await savedView(api, { name: 'Mis almacenes' })
  const other = await savedView(api, { name: 'Sedes' })

  return { api, view, other }
}

describe('PATCH /api/t/:slug/views/:id', () => {
  it('@id:companies-356-3 the state alone: the view keeps its name and its place, and the others do not change', async () => {
    const { api, view, other } = await withTwoViews()
    const state = stateOf({ sort: '-people', q: 'norte', pageSize: 25, hidden: ['code'], f: {} })

    const response = await api.update(view.id, { state })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: view.id, name: 'Mis almacenes', state })
    expect((await listed(api)).items).toEqual([{ ...view, state }, other])
  })

  it('@id:companies-356-3 the name alone, trimmed and in NFC: the view keeps its state', async () => {
    const { api, view, other } = await withTwoViews()

    const response = await api.update(view.id, { name: ' Almace\u0301n ' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ...view, name: 'Almac\u00e9n' })
    expect((await listed(api)).items).toEqual([{ ...view, name: 'Almac\u00e9n' }, other])
  })

  it('@id:companies-356-3 the name and the state at once', async () => {
    const { api, view } = await withTwoViews()
    const changed = { name: 'Otra', state: stateOf({ q: 'sur' }) }

    expect((await api.update(view.id, changed)).status).toBe(200)

    expect((await listed(api)).items[0]).toEqual({ id: view.id, ...changed })
  })

  it('@id:companies-356-2 its own name with another case is no other view’s', async () => {
    const { api, view } = await withTwoViews()

    expect((await api.update(view.id, { name: 'MIS almacenes' })).status).toBe(200)

    expect(await namesOf(api)).toEqual(['MIS almacenes', 'Sedes'])
  })

  it('@id:companies-356-2 the name of another view is a 409, and its state does not change either', async () => {
    const { api, view, other } = await withTwoViews()

    const response = await api.update(view.id, { name: 'SEDES', state: stateOf({ q: 'norte' }) })

    await expectProblem(response, TAKEN)
    expect((await listed(api)).items).toEqual([view, other])
  })

  it('@id:companies-356-2 a name used in the other table is free in this one', async () => {
    const { api, view } = await withTwoViews()
    await savedView(api, { name: 'Cambios', table: HISTORY })

    expect((await api.update(view.id, { name: 'Cambios' })).status).toBe(200)
  })

  it('@id:companies-356-2 two views renamed to one name at once: one 200 and one 409', async () => {
    const { api, view, other } = await withTwoViews()

    const answers = await Promise.all([
      api.update(view.id, { name: 'Zonas' }),
      api.update(other.id, { name: 'ZONAS' }),
    ])

    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
    const names = await namesOf(api)
    expect(names.filter((name) => name.toLowerCase() === 'zonas')).toHaveLength(1)
  })

  const invalid: [string, unknown][] = [
    ['no JSON', '{'],
    ['nothing to change', {}],
    ['an unknown key', { name: 'Otra', table: HISTORY }],
    ...Object.entries(INVALID_NAMES).map(([what, name]): [string, unknown] => [what, { name }]),
    ...Object.entries(INVALID_STATES).map(([what, state]): [string, unknown] => [
      `state: ${what}`,
      { state },
    ]),
  ]
  for (const [what, body] of invalid)
    it(`@id:companies-356-3 ${what} is refused and the view does not change`, async () => {
      const { api, view, other } = await withTwoViews()

      await expectProblem(await api.update(view.id, body), refusalOf(body))
      expect((await listed(api)).items).toEqual([view, other])
    })

  for (const [what, id] of [
    ['does not exist', newKey()],
    ['has an id that is no id', 'nope'],
  ] as const)
    it(`@id:companies-356-3 a view that ${what} is a 404`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.update(id, { name: 'Otra' }), NOT_FOUND)
    })

  it('@id:companies-356-4 a deleted view is a 404 and does not come back', async () => {
    const { api, view } = await withTwoViews()
    expect((await api.remove(view.id)).status).toBe(204)

    await expectProblem(await api.update(view.id, { state: stateOf() }), NOT_FOUND)
    expect(await namesOf(api)).toEqual(['Sedes'])
  })
})
