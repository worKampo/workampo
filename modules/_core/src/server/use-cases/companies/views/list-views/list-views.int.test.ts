import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember } from '../../units/units.test-support'
import {
  apiOf,
  HISTORY,
  listed,
  namesOf,
  northwindViews,
  savedView,
  stateOf,
  UNITS,
} from '../views.test-support'

// Ticket #356: GET /api/t/:slug/views?table=, the caller's own views of one table.

describe('GET /api/t/:slug/views', () => {
  it('@id:companies-356-1 with nothing saved: no views, none used, not full', async () => {
    const { api } = await northwindViews()

    expect(await listed(api)).toEqual({ items: [], last: null, full: false })
  })

  it('@id:companies-356-1 gives the views in the order they were saved, each with only its id, name and state', async () => {
    const { api } = await northwindViews()
    const first = await savedView(api, { name: 'Zonas', state: stateOf({ q: 'zona' }) })
    const second = await savedView(api, { name: 'Almacenes' })

    expect((await listed(api)).items).toEqual([
      { id: first.id, name: 'Zonas', state: stateOf({ q: 'zona' }) },
      { id: second.id, name: 'Almacenes', state: stateOf() },
    ])
  })

  it('@id:companies-356-1 the views of one table are not in the other', async () => {
    const { api } = await northwindViews()
    await savedView(api, { name: 'Mis almacenes' })
    await savedView(api, { name: 'Mis cambios', table: HISTORY })

    expect(await namesOf(api, UNITS)).toEqual(['Mis almacenes'])
    expect(await namesOf(api, HISTORY)).toEqual(['Mis cambios'])
  })

  it('@id:companies-356-1 Equipo has views of its own, like the other tables', async () => {
    const { api } = await northwindViews()
    const state = stateOf({ f: { role: ['owner', 'admin'] } })
    await savedView(api, { name: 'Quien manda', table: 'core.members', state })

    expect(await namesOf(api, 'core.members')).toEqual(['Quien manda'])
    expect(await namesOf(api, UNITS)).toEqual([])
  })

  it('@id:companies-356-1 whoever can only look at one unit has views too', async () => {
    const { company } = await northwindViews()
    const viewer = await addMember(company, { roles: [{ role: 'viewer' }] })
    const api = apiOf(viewer, company)

    await savedView(api, { name: 'Mis almacenes' })

    expect(await namesOf(api)).toEqual(['Mis almacenes'])
  })

  it('@id:companies-356-8 says it is full only at the cap, and never the number of the cap', async () => {
    const { api } = await northwindViews({ cap: 2 })
    await savedView(api, { name: 'Una' })
    expect((await listed(api)).full).toBe(false)

    await savedView(api, { name: 'Dos' })

    const atCap = await listed(api)
    expect(atCap.full).toBe(true)
    expect(Object.keys(atCap).sort()).toEqual(['full', 'items', 'last'])
    expect((await listed(api, HISTORY)).full).toBe(false)
  })

  for (const [what, path] of [
    ['no table', ''],
    ['an empty table', '?table='],
    ['a table with no views', '?table=core.settings'],
  ] as const)
    it(`@id:companies-356-1 ${what} is refused`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.call({ path }), {
        status: 400,
        code: 'companies.invalid_request',
      })
    })
})
