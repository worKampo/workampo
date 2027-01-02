import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { beforeEach, describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { bo } from '../../../../access/staff.test-support'
import {
  OWNED,
  PLACES,
  requestsOf,
  solBakery,
} from '../../../limit-requests/_shared/limit-requests.test-support'
import { settingsAs } from '../_shared/platform-settings/platform-settings.test-support'

// Ticket #829: the team leaves a limit as it is though they asked for more.

const TEN = { key: PLACES, asked: 10, purpose: 'Abrimos dos fincas' }

// The companies stay: whole ones, with what hangs from them.
beforeEach(() => env.DB_GLOBAL.prepare('DELETE FROM core_platform_setting').run())

type Staff = Awaited<ReturnType<typeof settingsAs>>

const requestIn = async (staff: Staff, { owner, key }: { owner: string; key: string }) =>
  (await staff.limitsOf(owner)).find((limit) => limit.key === key)?.request
const historyOf = async (staff: Staff, owner: string) =>
  (await staff.historyOf(owner)).filter(({ setting }) => setting)

describe('a limit left as it is', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:companies-829-4 the %s says why, the company reads it, and may ask again',
    async (role) => {
      const staff = await settingsAs(role)
      const { company, api } = await solBakery()
      const where = { owner: `companies/${company.id}`, key: PLACES }
      await api.asked(TEN)
      const request = await requestIn(staff, where)
      expect(request).toMatchObject({ asked: 10, purpose: TEN.purpose, by: expect.any(String) })

      expect((await staff.decline(request?.id ?? '')).status).toBe(204)

      expect(await requestIn(staff, where)).toBeNull()
      expect(await api.places()).toMatchObject({
        max: 3,
        request: { status: 'declined', answer: 'No cabe en tu plan' },
      })
      expect(await historyOf(staff, where.owner)).toMatchObject([
        {
          setting: { key: PLACES, step: { kind: 'kept', asked: 10, max: 3 } },
          staff: { by: staff.email, reason: 'No cabe en tu plan' },
        },
      ])
      await api.asked({ ...TEN, asked: 5 })
      expect(await requestIn(staff, where)).toMatchObject({ asked: 5 })
    },
  )

  it('the answer is no longer read once the limit changes', async () => {
    const staff = await settingsAs('support')
    const { company, api } = await solBakery()
    await api.asked(TEN)
    const limits = await staff.limitsOf(`companies/${company.id}`)
    const places = limits.find(({ key }) => key === PLACES)
    await staff.decline(places?.request?.id ?? '')

    await staff.changed(places?.id ?? '', { value: 4 })

    expect(await api.places()).toMatchObject({ max: 4, request: null })
  })

  it('of a person, it is in their history', async () => {
    const staff = await settingsAs('support')
    const { owner } = await solBakery()
    const marta = requestsOf(owner)
    await marta.asked({ key: OWNED, asked: 10 })
    const where = { owner: `users/${owner.userId}`, key: OWNED }

    await staff.decline((await requestIn(staff, where))?.id ?? '')

    expect((await marta.owned()).request).toMatchObject({ status: 'declined' })
    expect(await historyOf(staff, where.owner)).toMatchObject([
      { setting: { key: OWNED, step: { kind: 'kept', asked: 10 } } },
    ])
  })

  it('two of the team at once: only one answers, with one entry', async () => {
    const staff = await settingsAs('support')
    const { company, api } = await solBakery()
    await api.asked(TEN)
    const owner = `companies/${company.id}`
    const id = (await requestIn(staff, { owner, key: PLACES }))?.id ?? ''

    const answers = await Promise.all([staff.decline(id, 'Uno'), staff.decline(id, 'Dos')])

    expect(answers.map(({ status }) => status).sort()).toEqual([204, 409])
    expect(await historyOf(staff, owner)).toHaveLength(1)
    await expectProblem(await staff.decline(id), {
      status: 409,
      code: 'companies.request_answered',
    })
  })

  it('needs a reason, a request that is there, and someone of the team', async () => {
    const staff = await settingsAs('support')
    const { company, api } = await solBakery()
    await api.asked(TEN)
    const owner = `companies/${company.id}`
    const id = (await requestIn(staff, { owner, key: PLACES }))?.id ?? ''

    await expectProblem(await staff.decline(id, '  '), {
      status: 400,
      code: 'companies.invalid_request',
    })
    await expectProblem(await staff.decline('nothing'), {
      status: 404,
      code: 'companies.not_found',
    })
    const body = { reason: 'No' }
    expect((await bo(`/requests/${id}/decline`, { method: 'POST', body })).status).toBe(401)
    expect(await requestIn(staff, { owner, key: PLACES })).toMatchObject({ id })
  })
})
