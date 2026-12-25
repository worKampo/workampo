import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSlug, post, valid } from '../creation/create-company/create-company.test-support'
import { addMember, type Company, ownCompany } from '../units/units.test-support'
import {
  apiOf,
  listed,
  namesOf,
  northwindViews,
  savedView,
  stateOf,
  UNITS,
  viewsApi,
} from './views.test-support'

// Ticket #356, E5: the views are of each person and each company. Somebody else's does not exist for the caller: the
// same 404 as an unknown one, whatever their role.

const NOT_FOUND = { status: 404, code: 'companies.view_not_found' }

describe('the views of somebody else', () => {
  it('@id:companies-356-5 another person of the company, its owner included, does not see them and can use the same name', async () => {
    const { company, api } = await northwindViews()
    const bea = apiOf(await addMember(company, { roles: [{ role: 'viewer' }] }), company)
    const beas = await savedView(bea, { name: 'Mis almacenes' })

    expect(await namesOf(api)).toEqual([])
    await savedView(api, { name: 'Mis almacenes', state: stateOf({ q: 'norte' }) })

    expect((await listed(bea)).items).toEqual([beas])
  })

  it('@id:companies-356-5 changing or deleting them is a 404, the same as an unknown one, and leaves them as they were', async () => {
    const { company, api } = await northwindViews()
    const bea = apiOf(await addMember(company, { roles: [{ role: 'viewer' }] }), company)
    const view = await savedView(bea, { name: 'Mis almacenes' })
    expect((await bea.use({ table: UNITS, view: view.id })).status).toBe(204)

    await expectProblem(await api.update(view.id, { name: 'Robada' }), NOT_FOUND)
    await expectProblem(await api.update(view.id, { state: stateOf({ q: 'x' }) }), NOT_FOUND)
    await expectProblem(await api.remove(view.id), NOT_FOUND)

    expect(await listed(bea)).toEqual({ items: [view], last: view.id, full: false })
  })

  it('@id:companies-356-5 using them last answers the same as an unknown one, shows nothing of them, and leaves them as they were', async () => {
    const { company, api } = await northwindViews()
    const bea = apiOf(await addMember(company, { roles: [{ role: 'viewer' }] }), company)
    const view = await savedView(bea, { name: 'Mis almacenes' })
    expect((await bea.use({ table: UNITS, view: view.id })).status).toBe(204)

    for (const id of [crypto.randomUUID(), view.id]) {
      const response = await api.use({ table: UNITS, view: id })
      expect([response.status, await response.text()]).toEqual([204, ''])
      // Only the id the caller sent comes back, never the view behind it.
      expect(await listed(api)).toEqual({ items: [], last: id, full: false })
    }

    expect(await listed(bea)).toEqual({ items: [view], last: view.id, full: false })
  })

  it('@id:companies-356-5 the same person in another company starts with none, and reaches none of the first from there', async () => {
    const { owner, api } = await northwindViews()
    const response = await post(owner.token, {
      body: { ...valid, name: 'Granja Sur', slug: newSlug() },
    })
    expect(response.status).toBe(201)
    const granja = apiOf(owner, await response.json<Company>())
    const view = await savedView(api, { name: 'Mis almacenes' })
    expect((await api.use({ table: UNITS, view: view.id })).status).toBe(204)

    expect(await listed(granja)).toEqual({ items: [], last: null, full: false })
    await expectProblem(await granja.update(view.id, { name: 'Robada' }), NOT_FOUND)
    await expectProblem(await granja.remove(view.id), NOT_FOUND)

    expect(await listed(api)).toEqual({ items: [view], last: view.id, full: false })
  })

  it('@id:companies-356-5 the address of a company the person is not in is a 404 for every call, and without a session a 401', async () => {
    const { company, api } = await northwindViews()
    const view = await savedView(api, { name: 'Mis almacenes' })
    const stranger = await ownCompany('Contoso')

    for (const [token, problem] of [
      [stranger.owner.token, { status: 404, code: 'companies.not_found' }],
      [null, { status: 401, code: 'access.unauthenticated' }],
    ] as const) {
      const theirs = viewsApi({ token, slug: company.slug })
      for (const answer of [
        await theirs.list(),
        await theirs.create({ table: UNITS, name: 'Intrusa', state: stateOf() }),
        await theirs.update(view.id, { name: 'Robada' }),
        await theirs.remove(view.id),
        await theirs.use({ table: UNITS, view: 'off' }),
      ])
        await expectProblem(answer, problem)
    }
    expect(await listed(api)).toEqual({ items: [view], last: null, full: false })
  })
})
