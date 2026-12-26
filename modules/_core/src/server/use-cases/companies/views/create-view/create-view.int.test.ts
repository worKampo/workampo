import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import {
  HISTORY,
  INVALID_NAMES,
  INVALID_STATES,
  listed,
  namesOf,
  northwindViews,
  refusalOf,
  savedView,
  stateOf,
  UNITS,
  type View,
} from '../views.test-support'

// Ticket #356: POST /api/t/:slug/views saves a view of a table with a name of its own.

const TAKEN = { status: 409, code: 'companies.view_name_taken' }
const INVALID = { status: 400, code: 'companies.invalid_request' }

describe('POST /api/t/:slug/views', () => {
  it('@id:companies-356-1 saves the view with everything the table controls, and gives it back', async () => {
    const { api } = await northwindViews()
    const state = {
      q: 'núria 山田',
      sort: '-people',
      hidden: ['code', 'admins'],
      pageSize: 100,
      f: { kind: ['Almacén', 'a, 5%'], state: ['off'] },
    }

    const response = await api.create({ table: UNITS, name: 'Mis almacenes', state })

    expect(response.status).toBe(201)
    const view = await response.json<View>()
    expect(view).toEqual({ id: expect.any(String), name: 'Mis almacenes', state })
    expect((await listed(api)).items).toEqual([view])
  })

  for (const pageSize of [25, 50, 100])
    it(`@id:companies-356-1 keeps a page size of ${pageSize}`, async () => {
      const { api } = await northwindViews()

      await savedView(api, { name: 'Mis almacenes', state: stateOf({ pageSize }) })

      expect((await listed(api)).items[0]?.state.pageSize).toBe(pageSize)
    })

  for (const [what, typed, kept] of [
    ['trims it', '  Mis almacenes \t', 'Mis almacenes'],
    ['stores it in NFC', 'Almace\u0301n', 'Almac\u00e9n'],
    ['takes 40 characters', 'a'.repeat(40), 'a'.repeat(40)],
    ['counts them after trimming', ` ${'a'.repeat(40)} `, 'a'.repeat(40)],
    ['counts by code point, not by UTF-16 unit', '📦'.repeat(40), '📦'.repeat(40)],
    ['takes a single character', 'ñ', 'ñ'],
    ['keeps markup and any script as text', '<b>山田</b> «א»', '<b>山田</b> «א»'],
  ] as const)
    it(`@id:companies-356-2 the name: ${what}`, async () => {
      const { api } = await northwindViews()

      expect((await savedView(api, { name: typed })).name).toBe(kept)
      expect(await namesOf(api)).toEqual([kept])
    })

  for (const [what, name] of Object.entries(INVALID_NAMES))
    it(`@id:companies-356-2 ${what} is refused and nothing is saved`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.create({ table: UNITS, name, state: stateOf() }), INVALID)
      expect(await namesOf(api)).toEqual([])
    })

  for (const [what, first, again] of [
    ['the same name', 'Mis almacenes', 'Mis almacenes'],
    ['with another case', 'Mis almacenes', 'mis ALMACENES'],
    ['with spaces around', 'Mis almacenes', '  Mis almacenes '],
    ['with its accents typed apart', 'Almac\u00e9n', 'ALMACE\u0301N'],
  ] as const)
    it(`@id:companies-356-2 a name already used, ${what}, is a 409 and is not saved`, async () => {
      const { api } = await northwindViews()
      await savedView(api, { name: first })

      await expectProblem(await api.create({ table: UNITS, name: again, state: stateOf() }), TAKEN)
      expect(await namesOf(api)).toEqual([first])
    })

  it('@id:companies-356-2 an accent makes another name, and the other table has names of its own', async () => {
    const { api } = await northwindViews()
    await savedView(api, { name: 'Almacén' })

    await savedView(api, { name: 'Almacen' })
    await savedView(api, { name: 'Almacén', table: HISTORY })

    expect(await namesOf(api)).toEqual(['Almacén', 'Almacen'])
    expect(await namesOf(api, HISTORY)).toEqual(['Almacén'])
  })

  for (const [what, state] of Object.entries(INVALID_STATES))
    it(`@id:companies-356-1 ${what} is refused and nothing is saved`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.create({ table: UNITS, name: 'Vista', state }), INVALID)
      expect(await namesOf(api)).toEqual([])
    })

  for (const [what, body] of [
    ['no JSON', '{'],
    ['an empty body', {}],
    ['no table', { name: 'Vista', state: stateOf() }],
    ['a table with no views', { table: 'core.settings', name: 'Vista', state: stateOf() }],
    ['no name', { table: UNITS, state: stateOf() }],
    ['no state', { table: UNITS, name: 'Vista' }],
  ] as const)
    it(`@id:companies-356-1 a body with ${what} is refused and nothing is saved`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.create(body), refusalOf(body))
      expect(await namesOf(api)).toEqual([])
    })
})
