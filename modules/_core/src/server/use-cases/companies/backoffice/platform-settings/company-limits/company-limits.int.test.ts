import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { beforeEach, describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { bo } from '../../../../access/staff.test-support'
import {
  invitationsApi,
  invite,
  itemFor,
} from '../../../invitations/_shared/invitations-api.test-support'
import { addMember, insertUnit, ownCompany, rootOf } from '../../../units/units.test-support'
import {
  type LimitUse,
  OWNED,
  PEOPLE,
  PLACES,
  settingsAs,
  VIEWS,
} from '../_shared/platform-settings/platform-settings.test-support'

// Ticket #851: what a company uses of each of its limits, in its record of the backoffice.

// The companies stay: whole ones, with what hangs from them.
beforeEach(() => env.DB_GLOBAL.prepare('DELETE FROM core_platform_setting').run())

const ofKey = (items: readonly LimitUse[], key: string) => items.find((item) => item.key === key)

describe('the limits of a company', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:companies-851-1 the %s raises one from there, and it says it is an exception',
    async (role) => {
      await (await settingsAs('owner')).changed(PEOPLE, { value: 3 })
      const staff = await settingsAs(role)
      const { company, owner } = await ownCompany('Northwind')
      const before = await staff.limitsOf(`companies/${company.id}`)
      expect(ofKey(before, PEOPLE)).toMatchObject({ id: PEOPLE, for: 'all', value: 3, used: 1 })

      await staff.created({ key: PEOPLE, companyId: company.id, value: 10, reason: 'Abren sede' })

      const limit = ofKey(await staff.limitsOf(`companies/${company.id}`), PEOPLE)
      expect(limit).toMatchObject({
        for: 'company',
        value: 10,
        general: 3,
        used: 1,
        level: 'ok',
        lastChange: { by: staff.email, reason: 'Abren sede' },
      })
      expect((await staff.list('?f.for=company')).items).toMatchObject([{ id: limit?.id }])
      const caller = { token: owner.token, company }
      const nine = Array.from({ length: 9 }, () => itemFor(company.id))
      await invite(caller, nine)
      expect((await invitationsApi(caller).create([itemFor(company.id)])).status).not.toBe(201)
      expect(ofKey(await staff.limitsOf(`companies/${company.id}`), PEOPLE)?.used).toBe(10)
    },
  )

  it('@id:companies-851-2 near the limit from 80 %, and full at it, only with what is its own', async () => {
    const support = await settingsAs('support')
    const { company } = await ownCompany('Northwind')
    const { company: other } = await ownCompany('Contoso')
    await addMember(other, { roles: [] })
    for (const name of ['Bea', 'Leo', 'Zoe']) await addMember(company, { name, roles: [] })
    await insertUnit(company, { name: 'Sede', kind: 'Sede', parent: rootOf(company) })
    const { id } = await support.created({ key: PEOPLE, companyId: company.id, value: 5 })
    await support.created({ key: PEOPLE, companyId: other.id, value: 2 })

    const near = await support.limitsOf(`companies/${company.id}`)
    await support.changed(id, { value: 4 })
    const full = await support.limitsOf(`companies/${company.id}`)

    expect(near.map(({ key }) => key)).toEqual([PEOPLE, PLACES, VIEWS])
    expect(ofKey(near, PEOPLE)).toMatchObject({ used: 4, value: 5, level: 'near' })
    expect(ofKey(near, PLACES)).toMatchObject({ used: 1, level: 'ok' })
    expect(ofKey(near, VIEWS)).toMatchObject({ used: null, level: 'ok' })
    expect(ofKey(full, PEOPLE)).toMatchObject({ used: 4, value: 4, level: 'full' })
  })

  it('what one person has of their own there is not the figure of the company', async () => {
    const support = await settingsAs('support')
    const { company, owner } = await ownCompany('Northwind')
    await support.created({
      key: VIEWS,
      companyId: company.id,
      personId: owner.userId,
      value: 40,
    })

    const limits = await support.limitsOf(`companies/${company.id}`)

    expect(ofKey(limits, VIEWS)).toMatchObject({ for: 'all', value: 20 })
  })

  it('are only for the team, and of a company that is there', async () => {
    const support = await settingsAs('support')

    expect((await bo('/companies/nobody/limits')).status).toBe(401)
    await expectProblem(await support.askLimits('companies/nobody'), {
      status: 404,
      code: 'companies.not_found',
    })
  })
})

describe('the limits of a person', () => {
  it('@id:companies-851-3 without their exception the general one is back, and they keep their companies', async () => {
    const support = await settingsAs('support')
    await (await settingsAs('owner')).changed(OWNED, { value: 1 })
    const { company, owner } = await ownCompany('Northwind')
    const { id } = await support.created({ key: OWNED, personId: owner.userId, value: 5 })
    const path = `users/${owner.userId}`
    expect(await support.limitsOf(path)).toMatchObject([
      { key: OWNED, for: 'person', value: 5, general: 1, used: 1, level: 'ok' },
    ])

    expect((await support.remove(id)).status).toBe(204)

    expect(await support.limitsOf(path)).toMatchObject([
      { key: OWNED, for: 'all', value: 1, general: 1, used: 1, level: 'full' },
    ])
    const kept = await env.DB_GLOBAL.prepare('SELECT status FROM core_company WHERE id = ?')
      .bind(company.id)
      .first()
    expect(kept).toEqual({ status: 'active' })
  })

  it('are only for the team, and of a person who is there', async () => {
    const support = await settingsAs('support')

    expect((await bo('/users/nobody/limits')).status).toBe(401)
    await expectProblem(await support.askLimits('users/nobody'), {
      status: 404,
      code: 'companies.not_found',
    })
  })
})
