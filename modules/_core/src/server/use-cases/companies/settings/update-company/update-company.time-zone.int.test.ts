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

// Ticket #809: the time zone of the company, with its entry in the same write.

const CHANGED = 'core.company.time_zone_changed'

async function example() {
  const { company, luis } = await northwind()
  const other = await northwind()
  const timeZoneOf = async ({ token, slug } = { token: luis.token, slug: company.slug }) =>
    (await (await context(token, slug)).json<{ timeZone: string }>()).timeZone
  const changes = async () =>
    (await entriesOf(company.id))
      .filter(({ action }) => action === CHANGED)
      .flatMap((entry) => entry.changes)
      .map(({ before, after }) => ({ before, after }))

  return { company, luis, other, timeZoneOf, changes, api: settingsApi(company.slug) }
}

describe('changing the time zone', () => {
  it('@id:companies-809-1 it is saved with its entry, and no other company changes', async () => {
    const { company, luis, other, timeZoneOf, api } = await example()

    const response = await api.update(luis.token, { timeZone: 'Atlantic/Canary' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ timeZone: 'Atlantic/Canary', configVersion: 2 })
    expect(await timeZoneOf()).toBe('Atlantic/Canary')
    expect(await timeZoneOf({ token: other.luis.token, slug: other.company.slug })).toBe(
      'Europe/Madrid',
    )
    const entry = onlyEntry(await entriesOf(company.id), CHANGED)
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'company',
      target_id: company.id,
      changes: [
        { field: 'time_zone', type: 'text', before: 'Europe/Madrid', after: 'Atlantic/Canary' },
      ],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({ direct: [company.name], above: [] })
  })

  it('@id:companies-809-1 the one it already has leaves no entry, also when it is sent twice at once', async () => {
    const { luis, timeZoneOf, changes, api } = await example()

    expect((await api.update(luis.token, { timeZone: 'Europe/Madrid' })).status).toBe(200)
    expect(await changes()).toEqual([])
    await Promise.all(
      [1, 2].map(async () =>
        expect((await api.update(luis.token, { timeZone: 'Atlantic/Canary' })).status).toBe(200),
      ),
    )

    expect(await timeZoneOf()).toBe('Atlantic/Canary')
    expect(await changes()).toEqual([{ before: 'Europe/Madrid', after: 'Atlantic/Canary' }])
  })

  it('@id:companies-809-1 a write that fails leaves neither the change nor its entry', async () => {
    const { company, luis, timeZoneOf, changes, api } = await example()

    await whileFailing(
      { write: 'UPDATE ON core_company_config', when: `NEW.tenant_id = '${company.id}'` },
      async () => {
        expect((await api.update(luis.token, { timeZone: 'Atlantic/Canary' })).status).toBe(500)
      },
    )

    expect(await timeZoneOf()).toBe('Europe/Madrid')
    expect(await changes()).toEqual([])
  })

  it('@id:companies-809-4 a zone of another country, the country, or two settings at once, is refused', async () => {
    const { luis, timeZoneOf, changes, api } = await example()

    for (const body of [
      { timeZone: 'America/Santiago' },
      { timeZone: 'UTC' },
      { timeZone: null },
      { country: 'ES' },
      { timeZone: 'Atlantic/Canary', defaultLanguage: 'en' },
    ])
      await expectProblem(await api.update(luis.token, body), {
        status: 400,
        code: 'companies.invalid_request',
      })

    expect(await timeZoneOf()).toBe('Europe/Madrid')
    expect(await changes()).toEqual([])
  })
})
