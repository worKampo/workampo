import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { requestsOf, solBakery } from '../../../limit-requests/_shared/limit-requests.test-support'
import { insertUnit, ownCompany, rootOf, unitsApi } from '../../../units/units.test-support'
import {
  OWNED,
  PEOPLE,
  PLACES,
  settingsAs,
} from '../_shared/platform-settings/platform-settings.test-support'

// Ticket #829: changing a limit answers whoever asked for more of it.

// The companies stay: whole ones, with what hangs from them.
beforeEach(() => env.DB_GLOBAL.prepare('DELETE FROM core_platform_setting').run())

type Staff = Awaited<ReturnType<typeof settingsAs>>

const limitOf = async (staff: Staff, { owner, key }: { owner: string; key: string }) =>
  (await staff.limitsOf(owner)).find((limit) => limit.key === key)

describe('a figure of their own answers the request', () => {
  it('@id:companies-829-3 also one under what they asked for, and they may add up to it', async () => {
    const staff = await settingsAs('support')
    const { owner, company, api } = await solBakery()
    for (const name of ['Norte', 'Sur', 'Este'])
      await insertUnit(company, { name, kind: 'Sede', parent: rootOf(company) })
    await api.asked({ key: PLACES, asked: 10 })
    await api.asked({ key: PEOPLE, asked: 100 })
    const where = `companies/${company.id}`
    const { id = '' } = (await limitOf(staff, { owner: where, key: PLACES })) ?? {}

    await staff.changed(id, { value: 8 })

    expect((await limitOf(staff, { owner: where, key: PLACES }))?.request).toBeNull()
    expect(await api.places()).toMatchObject({ used: 3, max: 8, request: null })
    const body = { parentId: company.id, name: 'Oeste', kind: 'Sede' }
    expect((await unitsApi(owner.token, company.slug).create(body)).status).toBe(201)
    // The other limit still waits.
    expect((await limitOf(staff, { owner: where, key: PEOPLE }))?.request).not.toBeNull()
  })

  it('the first one they have, of a company and of a person, and no limit too', async () => {
    const staff = await settingsAs('support')
    const { owner, company } = await ownCompany('Sol Bakery')
    const [inSol, marta] = [requestsOf(owner, company.slug), requestsOf(owner)]
    await inSol.asked({ key: PLACES, asked: 300 })
    await marta.asked({ key: OWNED, asked: 10 })

    await staff.created({ key: PLACES, companyId: company.id, value: 250 })
    await staff.created({ key: OWNED, personId: owner.userId, value: null })

    expect((await inSol.places()).request).toBeNull()
    expect((await marta.owned()).request).toBeNull()
    const ofPerson = await limitOf(staff, { owner: `users/${owner.userId}`, key: OWNED })
    expect(ofPerson).toMatchObject({ value: null, request: null })
  })

  it('of another company it answers nothing', async () => {
    const staff = await settingsAs('support')
    const [sol, other] = [await solBakery(), await ownCompany('Contoso')]
    await sol.api.asked({ key: PLACES, asked: 10 })

    await staff.created({ key: PLACES, companyId: other.company.id, value: 500 })

    expect((await sol.api.places()).request).toMatchObject({ status: 'waiting' })
  })

  it('a change that is refused answers nothing', async () => {
    const staff = await settingsAs('support')
    const { company, api } = await solBakery()
    await api.asked({ key: PLACES, asked: 10 })
    const { id = '' } =
      (await limitOf(staff, { owner: `companies/${company.id}`, key: PLACES })) ?? {}

    expect((await staff.change(id, { value: 8, version: 7 })).status).toBe(409)

    expect((await api.places()).request).toMatchObject({ status: 'waiting' })
  })
})

describe('the figure for everyone', () => {
  it('answers those it reaches who get all they asked for', async () => {
    const staff = await settingsAs('owner')
    const asking = async (asked: number) => {
      const { owner, company } = await ownCompany('Contoso')
      const api = requestsOf(owner, company.slug)
      await api.asked({ key: PLACES, asked })

      return api
    }
    const [enough, more, own] = [await asking(250), await asking(900), await solBakery()]
    await own.api.asked({ key: PLACES, asked: 10 })

    await staff.changed(PLACES, { value: 300 })

    expect((await enough.places()).request).toBeNull()
    expect((await more.places()).request).toMatchObject({ status: 'waiting' })
    expect((await own.api.places()).request).toMatchObject({ status: 'waiting' })
  })
})
