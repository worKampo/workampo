import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember, ownCompany } from '../../units/units.test-support'
import {
  apiOf,
  capViews,
  HISTORY,
  listed,
  namesOf,
  northwindViews,
  savedView,
  stateOf,
  UNITS,
} from '../views.test-support'

// Ticket #356, E8: a person keeps a number of views of a table (#827: `core.max-views`), and requests at the same
// time never go over it nor leave two views with one name.

const FULL = { status: 409, code: 'companies.too_many_views' }
const ROUNDS = 5

const body = (name: string, table = UNITS) => ({ table, name, state: stateOf() })
const statuses = (answers: Response[]) => answers.map((answer) => answer.status).sort()

describe('the cap of saved views', () => {
  it('@id:companies-356-8 at the cap the next one is a 409 and is not saved', async () => {
    const { api } = await northwindViews({ cap: 2 })
    await savedView(api, { name: 'Una' })
    await savedView(api, { name: 'Dos' })

    await expectProblem(await api.create(body('Tres')), FULL)

    expect(await namesOf(api)).toEqual(['Una', 'Dos'])
  })

  it('@id:companies-356-8 it is by table, by person and by company', async () => {
    const { owner, company, api } = await northwindViews({ cap: 1 })
    const luis = await addMember(company, { roles: [{ role: 'admin' }], name: 'Luis' })
    const other = await ownCompany('Contoso')
    await capViews(other.company, 1)
    await savedView(api, { name: 'Una' })
    await expectProblem(await api.create(body('Dos')), FULL)

    await savedView(api, { name: 'Una', table: HISTORY })
    await savedView(apiOf(luis, company), { name: 'Una' })
    await savedView(apiOf(other.owner, other.company), { name: 'Una' })

    expect(await namesOf(apiOf(owner, company))).toEqual(['Una'])
  })

  it('@id:companies-356-8 deleting one leaves room for another', async () => {
    const { api } = await northwindViews({ cap: 1 })
    const view = await savedView(api, { name: 'Una' })
    expect((await api.remove(view.id)).status).toBe(204)
    expect((await listed(api)).full).toBe(false)

    await savedView(api, { name: 'Dos' })

    expect(await namesOf(api)).toEqual(['Dos'])
  })

  it('@id:companies-356-8 a full table still takes changes to its views', async () => {
    const { api } = await northwindViews({ cap: 1 })
    const view = await savedView(api, { name: 'Una' })

    const response = await api.update(view.id, { name: 'Otra', state: stateOf({ q: 'norte' }) })

    expect(response.status).toBe(200)
  })

  it('@id:companies-356-8 two at once with one place left: one 201 and one 409', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { api } = await northwindViews({ cap: 2 })
      await savedView(api, { name: 'Una' })

      const answers = await Promise.all([api.create(body('Dos')), api.create(body('Tres'))])

      expect(statuses(answers)).toEqual([201, 409])
      const refused = answers.find((answer) => answer.status === 409)
      expect(await refused?.json()).toMatchObject({ code: FULL.code })
      expect(await namesOf(api)).toHaveLength(2)
    }
  })

  it('@id:companies-356-2 two at once with one name: one 201 and one 409', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { api } = await northwindViews()

      const answers = await Promise.all([
        api.create(body('Mis almacenes')),
        api.create(body('MIS ALMACENES')),
      ])

      expect(statuses(answers)).toEqual([201, 409])
      const refused = answers.find((answer) => answer.status === 409)
      expect(await refused?.json()).toMatchObject({ code: 'companies.view_name_taken' })
      expect(await namesOf(api)).toHaveLength(1)
    }
  })
})
