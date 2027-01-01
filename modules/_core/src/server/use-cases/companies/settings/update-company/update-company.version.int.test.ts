import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { companyRow } from '../../copies/_shared/copy-rows.test-support'
import { context } from '../../creation/create-company/create-company.test-support'
import { entriesOf, northwind } from '../../history/history.test-support'
import { ampleLimit, asCaller, byUser, raceBefore } from '../../units/units.shard.test-support'
import { updateCompany } from './update-company.logic'
import { settingsApi } from './update-company.test-support'

// Ticket #548: the name of the company has a version and its settings, in another database, have theirs. A change that
// says an older one is refused without writing anything; without it, the last one wins, as before.

const STALE = { status: 409, code: 'companies.stale_version' }

async function example() {
  const { company, luis } = await northwind()
  const api = settingsApi(company.slug)

  return {
    company,
    luis,
    sent: api.sent,
    update: (body: unknown) => api.update(luis.token, body),
    read: async () => (await context(luis.token, company.slug)).json<object>(),
    entries: async () => (await entriesOf(company.id)).length,
  }
}

describe('the versions of a company', () => {
  it('@id:companies-548-8 the name and the settings count apart, and each answers the next one of its own', async () => {
    const { read, update } = await example()
    expect(await read()).toMatchObject({ version: 1, configVersion: 1 })

    const language = await update({ defaultLanguage: 'ca', version: 1 })
    const name = await update({ name: 'Northwind Global', version: 1 })
    const zone = await update({ timeZone: 'Atlantic/Canary', version: 2 })

    expect(await language.json()).toEqual({ defaultLanguage: 'ca', configVersion: 2 })
    expect(await name.json()).toEqual({ name: 'Northwind Global', version: 2 })
    expect(await zone.json()).toEqual({ timeZone: 'Atlantic/Canary', configVersion: 3 })
    expect(await read()).toMatchObject({
      name: 'Northwind Global',
      version: 2,
      defaultLanguage: 'ca',
      timeZone: 'Atlantic/Canary',
      configVersion: 3,
    })
  })

  it('@id:companies-548-7 a name put on an older one is refused: no row and no copy', async () => {
    const { company, update, sent } = await example()
    await update({ name: 'Northwind A', version: 1 })
    const before = { row: await companyRow(company.id), sent: sent.length }

    await expectProblem(await update({ name: 'Northwind B', version: 1 }), STALE)

    expect({ row: await companyRow(company.id), sent: sent.length }).toEqual(before)
  })

  for (const [what, body] of [
    ['language', { defaultLanguage: 'en' }],
    ['time zone', { timeZone: 'Atlantic/Canary' }],
  ] as const)
    it(`@id:companies-548-7 a ${what} put on older settings is refused, with nothing written`, async () => {
      const { update, read, entries } = await example()
      await update({ defaultLanguage: 'ca', version: 1 })
      const before = { company: await read(), entries: await entries() }

      await expectProblem(await update({ ...body, version: 1 }), STALE)

      expect({ company: await read(), entries: await entries() }).toEqual(before)
    })

  for (const [what, bodies] of [
    ['names', [{ name: 'Northwind A' }, { name: 'Northwind B' }]],
    ['languages', [{ defaultLanguage: 'ca' }, { defaultLanguage: 'en' }]],
  ] as const)
    it(`@id:companies-548-7 of two ${what} at once on the same version, one is saved and the other refused`, async () => {
      const { update } = await example()

      const answers = await Promise.all(bodies.map((body) => update({ ...body, version: 1 })))

      expect(answers.map(({ status }) => status).sort()).toEqual([200, 409])
    })

  it('@id:companies-548-7 another change between the check and the write: refused, nothing written', async () => {
    const { company, luis, update, read } = await example()
    const racing = raceBefore(/^update "core_company_config"/i, async () =>
      update({ timeZone: 'Atlantic/Canary' }),
    )

    await expect(
      updateCompany(racing, {
        ...(await asCaller(company, luis.userId)),
        by: byUser(luis.userId),
        limit: ampleLimit,
        input: { defaultLanguage: 'en', version: 1 },
      }),
    ).rejects.toMatchObject({ code: STALE.code })
    expect(await read()).toMatchObject({ defaultLanguage: 'es', configVersion: 2 })
  })

  it('@id:companies-548-8 the value someone else just put is no conflict, no new version and no second entry', async () => {
    const { update, entries } = await example()
    await update({ defaultLanguage: 'ca', version: 1 })
    await update({ name: 'Northwind Global', version: 1 })
    const before = await entries()

    const language = await update({ defaultLanguage: 'ca', version: 1 })
    const name = await update({ name: 'Northwind Global', version: 1 })

    expect(await language.json()).toEqual({ defaultLanguage: 'ca', configVersion: 2 })
    expect(await name.json()).toEqual({ name: 'Northwind Global', version: 2 })
    expect(await entries()).toBe(before)
  })

  it('@id:companies-548-8 without it, the last one wins as before', async () => {
    const { update, read } = await example()
    for (const body of [
      { name: 'Northwind A' },
      { name: 'Northwind B' },
      { defaultLanguage: 'ca' },
      { defaultLanguage: 'en' },
    ])
      expect((await update(body)).status).toBe(200)

    expect(await read()).toMatchObject({
      name: 'Northwind B',
      version: 3,
      defaultLanguage: 'en',
      configVersion: 3,
    })
  })

  it('@id:companies-548-8 without it, the version answered is that of the value answered, with others in between', async () => {
    const { company, luis, update, read } = await example()
    // Nothing before the first read; the same value before the write, and another before reading again.
    const others = [undefined, { defaultLanguage: 'en' }, { defaultLanguage: 'ca' }]
    const racing = raceBefore(
      { write: /^(select|update) .*"core_company_config"/is, times: others.length },
      async () => {
        const next = others.shift()
        if (next) await update(next)
      },
    )

    const answer = await updateCompany(racing, {
      ...(await asCaller(company, luis.userId)),
      by: byUser(luis.userId),
      limit: ampleLimit,
      input: { defaultLanguage: 'en' },
    })

    expect(answer).toEqual({ defaultLanguage: 'en', configVersion: 4 })
    expect(await read()).toMatchObject(answer)
  })

  it('@id:companies-548-7 the other refusals come first: a zone that is not of its country', async () => {
    const { update } = await example()
    await update({ defaultLanguage: 'ca' })

    await expectProblem(await update({ timeZone: 'America/Santiago', version: 1 }), {
      status: 400,
      code: 'companies.invalid_request',
    })
  })

  for (const [what, body] of [
    ['only the version', { version: 1 }],
    ['a version that is no number', { name: 'Otro', version: '1' }],
    ['the version by another name', { defaultLanguage: 'en', configVersion: 1 }],
  ] as const)
    it(`@id:companies-548-7 a change with ${what} is refused`, async () => {
      const { update } = await example()

      await expectProblem(await update(body), { status: 400, code: 'companies.invalid_request' })
    })
})
