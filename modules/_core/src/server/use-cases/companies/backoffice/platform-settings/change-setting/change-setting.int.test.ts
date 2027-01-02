import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { beforeEach, describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { coreLimits } from '#module'
import { readLimit } from '../../../../_shared/read-limit/read-limit'
import {
  addCompany,
  addUser,
} from '../../../../access/backoffice/_shared/all-users/all-users.test-support'
import {
  forgetSettings,
  OWNED,
  PEOPLE,
  PLACES,
  settingsAs,
  VIEWS,
} from '../_shared/platform-settings/platform-settings.test-support'

// Ticket #828: an exception is created, changed and removed, and a general setting only changed, each with its reason.

beforeEach(forgetSettings)

const INVALID = { status: 400, code: 'companies.invalid_request' }
const NOT_FOUND = { status: 404, code: 'companies.not_found' }
const STALE = { status: 409, code: 'companies.stale_version' }
const FORBIDDEN = { status: 403, code: 'companies.forbidden' }

const peopleOf = (tenantId: string) => readLimit(env, { setting: coreLimits[PEOPLE], tenantId })

describe('an exception', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:companies-828-1 the %s raises the limit of one company, and the others stay as they were',
    async (role) => {
      const staff = await settingsAs(role)
      const [northwind, contoso] = [await addCompany('Northwind'), await addCompany('Contoso')]

      const { id } = await staff.created({ key: PEOPLE, companyId: northwind, value: 50 })
      const changed = await staff.changed(id, { value: 80, reason: '  Abren otra sede ' })

      expect(await peopleOf(northwind)).toBe(80)
      expect(await peopleOf(contoso)).toBe(25)
      expect(changed).toMatchObject({
        id,
        for: 'company',
        company: { id: northwind, name: 'Northwind' },
        value: 80,
        general: 25,
        history: [
          {
            by: staff.email,
            reason: 'Abren otra sede',
            step: { kind: 'changed', before: 50, after: 80 },
          },
          { by: staff.email, reason: 'Crecen', step: { kind: 'created', after: 50 } },
        ],
      })
    },
  )

  it('@id:companies-828-2 removed, the general one is back, and its history stays for the next one', async () => {
    const support = await settingsAs('support')
    const companyId = await addCompany('Northwind')
    const { id } = await support.created({ key: PEOPLE, companyId, value: 10 })

    expect((await support.remove(id)).status).toBe(204)

    expect(await peopleOf(companyId)).toBe(25)
    await expectProblem(await support.ask(id), NOT_FOUND)
    await expectProblem(await support.remove(id), NOT_FOUND)
    const again = await support.created({ key: PEOPLE, companyId, value: 12 })
    expect(again.history.map(({ step }) => step)).toEqual([
      { kind: 'created', after: 12 },
      { kind: 'removed', before: 10 },
      { kind: 'created', after: 10 },
    ])
  })

  it('@id:companies-828-5 no limit for the companies of a person', async () => {
    const support = await settingsAs('support')
    const { id: personId } = await addUser({ name: 'Bea' })

    const created = await support.created({ key: OWNED, personId, value: null })

    expect(created).toMatchObject({ for: 'person', person: { name: 'Bea' }, value: null })
    expect(created.history).toMatchObject([{ step: { kind: 'created', after: null } }])
    expect(await readLimit(env, { setting: coreLimits[OWNED], userId: personId })).toBeNull()
  })

  it('of a person in a company is theirs only there, and its history is not that of the company', async () => {
    const support = await settingsAs('support')
    const companyId = await addCompany('Northwind')
    const { id: personId } = await addUser({ companies: [{ company: companyId }] })
    await support.created({ key: VIEWS, companyId, value: 30 })

    const created = await support.created({ key: VIEWS, companyId, personId, value: 40 })

    expect(created.for).toBe('member')
    expect(created.history).toHaveLength(1)
  })

  it('there is only one for each, and the same request sent twice creates one', async () => {
    const support = await settingsAs('support')
    const input = { key: PEOPLE, companyId: await addCompany('Northwind'), value: 50 }
    const key = crypto.randomUUID()

    const sent = [await support.create(input, { key }), await support.create(input, { key })]

    expect(sent.map(({ status }) => status)).toEqual([201, 201])
    await expectProblem(await support.create(input), {
      status: 409,
      code: 'companies.exception_exists',
    })
    await expectProblem(await support.create({ ...input, key: PLACES }, { key }), {
      status: 422,
      code: 'companies.idempotency_mismatch',
    })
    expect((await support.record(key)).history).toHaveLength(1)
  })

  it('is refused for whom the setting does not allow, and for who is not there', async () => {
    const support = await settingsAs('support')
    const companyId = await addCompany('Northwind')
    const { id: outsider } = await addUser({ name: 'Otra' })
    const { id: leaving } = await addUser({
      companies: [{ company: companyId, status: 'leaving' }],
    })

    for (const input of [
      { key: PEOPLE, value: 5 },
      { key: PEOPLE, personId: outsider, value: 5 },
      { key: OWNED, companyId, value: 5 },
      { key: 'core.max-cats', companyId, value: 5 },
    ])
      await expectProblem(await support.create(input), INVALID)
    for (const input of [
      { key: PEOPLE, companyId: 'nobody', value: 5 },
      { key: OWNED, personId: 'nobody', value: 5 },
      { key: VIEWS, companyId, personId: outsider, value: 5 },
      { key: VIEWS, companyId, personId: leaving, value: 5 },
    ])
      await expectProblem(await support.create(input), NOT_FOUND)
  })
})

describe('a general setting', () => {
  it('@id:companies-828-3 reaches every company but those with an exception', async () => {
    const admin = await settingsAs('admin')
    const [own, other] = [await addCompany('Northwind'), await addCompany('Contoso')]
    await admin.created({ key: PEOPLE, companyId: own, value: 7 })

    const changed = await admin.changed(PEOPLE, { value: 30 })

    expect(changed).toMatchObject({
      id: PEOPLE,
      for: 'all',
      value: 30,
      general: 30,
      history: [{ step: { kind: 'changed', before: 25, after: 30 } }],
    })
    expect(await peopleOf(other)).toBe(30)
    expect(await peopleOf(own)).toBe(7)
    expect((await admin.changed(PEOPLE, { value: null })).history).toHaveLength(2)
    expect(await peopleOf(other)).toBeNull()
  })

  it('@id:companies-828-4 Support sees it and cannot change it, nor anybody remove it', async () => {
    const support = await settingsAs('support')
    const owner = await settingsAs('owner')
    await owner.changed(PLACES, { value: 300 })

    expect((await support.record(PLACES)).value).toBe(300)
    await expectProblem(await support.change(PLACES, { value: 5 }), FORBIDDEN)
    for (const staff of [support, owner]) await expectProblem(await staff.remove(PLACES), NOT_FOUND)
    expect((await support.record(PLACES)).value).toBe(300)
  })
})

describe('a change', () => {
  it('needs a reason and a figure within its range', async () => {
    const owner = await settingsAs('owner')
    const companyId = await addCompany('Northwind')
    const { id } = await owner.created({ key: PEOPLE, companyId, value: 50 })

    for (const reason of ['', '   ', 'x'.repeat(501)]) {
      await expectProblem(await owner.change(id, { value: 60, reason: reason }), INVALID)
      await expectProblem(await owner.change(PLACES, { value: 60, reason: reason }), INVALID)
      await expectProblem(await owner.remove(id, { reason }), INVALID)
      await expectProblem(
        await owner.create({ key: PLACES, companyId, value: 60, reason }),
        INVALID,
      )
    }
    for (const value of [0, 10_001, 2.5, '5', undefined])
      await expectProblem(await owner.change(id, { value: value }), INVALID)
    expect(await owner.record(id)).toMatchObject({ value: 50, history: [{}] })
  })

  it('to the figure it already has leaves no entry', async () => {
    const owner = await settingsAs('owner')
    const companyId = await addCompany('Northwind')
    const { id } = await owner.created({ key: PEOPLE, companyId, value: 50 })

    expect((await owner.changed(id, { value: 50 })).history).toHaveLength(1)
    expect(await owner.changed(PEOPLE, { value: 25 })).toMatchObject({
      lastChange: null,
      history: [],
    })
  })

  it('@id:companies-828-7 made on a figure somebody else has changed since is refused, and so is removing it', async () => {
    const [ana, leo] = [await settingsAs('owner'), await settingsAs('admin')]
    const companyId = await addCompany('Northwind')
    const { id } = await ana.created({ key: PEOPLE, companyId, value: 50 })

    for (const setting of [id, PEOPLE]) {
      const { version } = await leo.record(setting)
      const saved = await ana.changed(setting, { value: 80, version })
      expect(saved.version).toBe(version + 1)

      await expectProblem(await leo.change(setting, { value: 60, version }), STALE)
      // What they both wanted is no conflict.
      expect((await leo.changed(setting, { value: 80, version })).version).toBe(version + 1)
      expect((await leo.record(setting)).history).toHaveLength(saved.history.length)
      expect((await leo.changed(setting, { value: 60, version: saved.version })).value).toBe(60)
    }

    await expectProblem(await leo.remove(id, { version: 1 }), STALE)
    expect((await leo.record(id)).value).toBe(60)
    expect((await leo.remove(id, { version: 3 })).status).toBe(204)
  })

  it('of what is not there is not found', async () => {
    const owner = await settingsAs('owner')

    await expectProblem(await owner.change('core.max-cats', { value: 5 }), NOT_FOUND)
    await expectProblem(await owner.change(crypto.randomUUID(), { value: 5 }), NOT_FOUND)
    await expectProblem(await owner.ask('core.max-cats'), NOT_FOUND)
  })
})
