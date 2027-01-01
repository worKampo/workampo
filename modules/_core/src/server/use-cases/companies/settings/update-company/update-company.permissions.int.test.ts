import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { companyRow } from '../../copies/_shared/copy-rows.test-support'
import { context, newSession } from '../../creation/create-company/create-company.test-support'
import { entriesOf, northwind } from '../../history/history.test-support'
import { addMember } from '../../units/units.test-support'
import { settingsApi } from './update-company.test-support'

// Tickets #303, E5, and #809, E5: who changes the settings of a company.

const CHANGES = [
  { name: 'Northwind Global' },
  { defaultLanguage: 'en' },
  { timeZone: 'Atlantic/Canary' },
]

describe('who may change the settings', () => {
  for (const change of CHANGES) {
    const [field] = Object.keys(change)

    it(`@id:companies-303-5 the owner and an administrator of the whole company: ${field}`, async () => {
      const { company, owner, luis } = await northwind()

      for (const person of [owner, luis])
        expect((await settingsApi(company.slug).update(person.token, change)).status).toBe(200)
    })

    it(`@id:companies-303-5 @id:companies-809-5 a member, a viewer or an administrator of one branch gets 403 and changes nothing: ${field}`, async () => {
      const { company, tree, luis } = await northwind()
      const people = [
        await addMember(company, { roles: [{ role: 'member' }] }),
        await addMember(company, { roles: [{ role: 'viewer' }] }),
        await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }] }),
      ]
      const state = async () => ({
        row: await companyRow(company.id),
        context: await (await context(luis.token, company.slug)).json(),
        entries: await entriesOf(company.id),
      })
      const before = await state()
      const api = settingsApi(company.slug)

      for (const person of people)
        await expectProblem(await api.update(person.token, change), {
          status: 403,
          code: 'companies.forbidden',
        })

      expect(await state()).toEqual(before)
      expect(api.sent).toEqual([])
    })

    it(`@id:companies-303-5 someone outside gets 404, and without a session 401: ${field}`, async () => {
      const { company } = await northwind()
      const before = await companyRow(company.id)
      const outsider = await newSession()
      const api = settingsApi(company.slug)

      await expectProblem(await api.update(outsider.token, change), {
        status: 404,
        code: 'companies.not_found',
      })
      expect((await api.update(undefined, change)).status).toBe(401)

      expect(await companyRow(company.id)).toEqual(before)
    })
  }
})
