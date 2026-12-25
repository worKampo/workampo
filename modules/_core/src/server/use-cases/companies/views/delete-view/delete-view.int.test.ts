import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import {
  HISTORY,
  listed,
  namesOf,
  newKey,
  northwindViews,
  savedView,
  UNITS,
} from '../views.test-support'

// Ticket #356, E4: DELETE /api/t/:slug/views/:id; a deleted view is forgotten as the last used too.

const NOT_FOUND = { status: 404, code: 'companies.view_not_found' }

describe('DELETE /api/t/:slug/views/:id', () => {
  it('@id:companies-356-4 deletes that view and no other, and its name is free again', async () => {
    const { api } = await northwindViews()
    const view = await savedView(api, { name: 'Mis almacenes' })
    await savedView(api, { name: 'Sedes' })
    await savedView(api, { name: 'Mis almacenes', table: HISTORY })

    const response = await api.remove(view.id)

    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
    expect(await namesOf(api)).toEqual(['Sedes'])
    expect(await namesOf(api, HISTORY)).toEqual(['Mis almacenes'])
    await savedView(api, { name: 'Mis almacenes' })
  })

  it('@id:companies-356-4 the last used view, once deleted, is no longer remembered', async () => {
    const { api } = await northwindViews()
    const view = await savedView(api, { name: 'Mis almacenes' })
    expect((await api.use({ table: UNITS, view: view.id })).status).toBe(204)
    expect((await api.use({ table: HISTORY, view: 'all' })).status).toBe(204)
    expect((await listed(api)).last).toBe(view.id)

    expect((await api.remove(view.id)).status).toBe(204)

    expect((await listed(api)).last).toBeNull()
    expect((await listed(api, HISTORY)).last).toBe('all')
  })

  it('@id:companies-356-4 deleting a view that is not the last used keeps the one remembered', async () => {
    const { api } = await northwindViews()
    const used = await savedView(api, { name: 'Mis almacenes' })
    const other = await savedView(api, { name: 'Sedes' })
    expect((await api.use({ table: UNITS, view: used.id })).status).toBe(204)

    expect((await api.remove(other.id)).status).toBe(204)

    expect((await listed(api)).last).toBe(used.id)
  })

  for (const [what, id] of [
    ['does not exist', newKey()],
    ['has an id that is no id', 'nope'],
  ] as const)
    it(`@id:companies-356-4 a view that ${what} is a 404`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.remove(id), NOT_FOUND)
    })

  it('@id:companies-356-4 deleting it twice is a 404 the second time', async () => {
    const { api } = await northwindViews()
    const view = await savedView(api, { name: 'Mis almacenes' })
    expect((await api.remove(view.id)).status).toBe(204)

    await expectProblem(await api.remove(view.id), NOT_FOUND)
  })
})
