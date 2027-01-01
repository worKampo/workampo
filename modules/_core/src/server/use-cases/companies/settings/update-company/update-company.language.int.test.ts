import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { context } from '../../creation/create-company/create-company.test-support'
import {
  entriesOf,
  northwind,
  onlyEntry,
  unitNames,
  whileFailing,
} from '../../history/history.test-support'
import { settingsApi } from './update-company.test-support'

// Ticket #303, E7: the default language of the company, with its entry in the same write.

const CHANGED = 'core.company.language_changed'

async function example() {
  const { company, luis } = await northwind()
  const other = await northwind()
  const languageOf = async ({ token, slug } = { token: luis.token, slug: company.slug }) =>
    (await (await context(token, slug)).json<{ defaultLanguage: string }>()).defaultLanguage
  const changes = async () =>
    (await entriesOf(company.id))
      .filter(({ action }) => action === CHANGED)
      .flatMap((entry) => entry.changes)
      .map(({ before, after }) => ({ before, after }))

  return { company, luis, other, languageOf, changes, api: settingsApi(company.slug) }
}

describe('changing the default language', () => {
  it('@id:companies-303-7 it is saved with its entry, and no other company changes', async () => {
    const { company, luis, other, languageOf, api } = await example()

    const response = await api.update(luis.token, { defaultLanguage: 'en' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ defaultLanguage: 'en', configVersion: 2 })
    expect(await languageOf()).toBe('en')
    expect(await languageOf({ token: other.luis.token, slug: other.company.slug })).toBe('es')
    const entry = onlyEntry(await entriesOf(company.id), CHANGED)
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'company',
      target_id: company.id,
      changes: [{ field: 'language', type: 'text', before: 'es', after: 'en' }],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({ direct: [company.name], above: [] })
  })

  it('@id:companies-303-7 the one it already has leaves no entry, also when it is sent twice at once', async () => {
    const { luis, languageOf, changes, api } = await example()

    expect((await api.update(luis.token, { defaultLanguage: 'es' })).status).toBe(200)
    expect(await changes()).toEqual([])
    await Promise.all(
      [1, 2].map(async () =>
        expect((await api.update(luis.token, { defaultLanguage: 'ca' })).status).toBe(200),
      ),
    )

    expect(await languageOf()).toBe('ca')
    expect(await changes()).toEqual([{ before: 'es', after: 'ca' }])
  })

  it('@id:companies-303-7 a write that fails leaves neither the change nor its entry', async () => {
    const { company, luis, languageOf, changes, api } = await example()

    await whileFailing(
      {
        write: 'UPDATE ON core_company_config',
        when: `NEW.tenant_id = '${company.id}'`,
      },
      async () => {
        expect((await api.update(luis.token, { defaultLanguage: 'en' })).status).toBe(500)
      },
    )

    expect(await languageOf()).toBe('es')
    expect(await changes()).toEqual([])
  })

  it('a language the app does not have, or both settings at once, is refused', async () => {
    const { luis, languageOf, changes, api } = await example()

    for (const body of [
      { defaultLanguage: 'fr' },
      { defaultLanguage: null },
      { defaultLanguage: 'en', name: 'Northwind Global' },
    ])
      await expectProblem(await api.update(luis.token, body), {
        status: 400,
        code: 'companies.invalid_request',
      })

    expect(await languageOf()).toBe('es')
    expect(await changes()).toEqual([])
  })
})
