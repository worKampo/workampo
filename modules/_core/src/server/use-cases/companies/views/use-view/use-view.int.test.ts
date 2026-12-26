import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember } from '../../units/units.test-support'
import {
  apiOf,
  HISTORY,
  listed,
  northwindViews,
  refusalOf,
  savedView,
  UNITS,
  type ViewsApi,
} from '../views.test-support'

// Ticket #356, E6: PATCH /api/t/:slug/views/last keeps the view last used in each table, by person.

async function use(api: ViewsApi, { table = UNITS, view }: { table?: string; view: string }) {
  const response = await api.use({ table, view })
  expect(response.status).toBe(204)
  expect(await response.text()).toBe('')
}

describe('PATCH /api/t/:slug/views/last', () => {
  it('@id:companies-356-6 remembers a saved view, and the next one takes its place', async () => {
    const { api } = await northwindViews()
    const first = await savedView(api, { name: 'Mis almacenes' })
    const second = await savedView(api, { name: 'Sedes' })

    await use(api, { view: first.id })
    expect((await listed(api)).last).toBe(first.id)
    await use(api, { view: second.id })

    expect((await listed(api)).last).toBe(second.id)
  })

  it('@id:companies-356-6 remembers a predefined view', async () => {
    const { api } = await northwindViews()

    await use(api, { view: 'off' })

    expect(await listed(api)).toEqual({ items: [], last: 'off', full: false })
  })

  it('@id:companies-356-6 the same view again changes nothing, also twice at once', async () => {
    const { api } = await northwindViews()

    await Promise.all([use(api, { view: 'off' }), use(api, { view: 'off' })])
    await use(api, { view: 'off' })

    expect((await listed(api)).last).toBe('off')
  })

  it('@id:companies-356-6 each table remembers its own', async () => {
    const { api } = await northwindViews()

    await use(api, { view: 'off' })
    expect((await listed(api, HISTORY)).last).toBeNull()
    await use(api, { table: HISTORY, view: 'all' })

    expect((await listed(api)).last).toBe('off')
    expect((await listed(api, HISTORY)).last).toBe('all')
  })

  it('@id:companies-356-6 saving or changing a view does not make it the last used', async () => {
    const { api } = await northwindViews()
    await use(api, { view: 'off' })

    const view = await savedView(api, { name: 'Mis almacenes' })
    expect((await api.update(view.id, { name: 'Otra' })).status).toBe(200)

    expect((await listed(api)).last).toBe('off')
  })

  it('@id:companies-356-5 each person of the company remembers their own', async () => {
    const { company, api } = await northwindViews()
    const bea = apiOf(await addMember(company, { roles: [{ role: 'viewer' }] }), company)

    await use(api, { view: 'off' })
    expect((await listed(bea)).last).toBeNull()
    await use(bea, { view: 'active' })

    expect((await listed(api)).last).toBe('off')
  })

  it('@id:companies-356-6 takes a view of 64 characters', async () => {
    const { api } = await northwindViews()

    await use(api, { view: 'v'.repeat(64) })
  })

  for (const [what, body] of [
    ['no JSON', '{'],
    ['an empty body', {}],
    ['no view', { table: UNITS }],
    ['an empty view', { table: UNITS, view: '' }],
    ['a view of 65 characters', { table: UNITS, view: 'v'.repeat(65) }],
    ['a null view', { table: UNITS, view: null }],
    ['no table', { view: 'off' }],
    ['a table with no views', { table: 'core.settings', view: 'off' }],
  ] as const)
    it(`@id:companies-356-6 ${what} is refused and nothing is remembered`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.use(body), refusalOf(body))
      expect((await listed(api)).last).toBeNull()
    })
})
