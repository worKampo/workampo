import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { bo } from '../../../../access/staff.test-support'
import {
  OWNED,
  PEOPLE,
  PLACES,
  requestsOf,
  solBakery,
} from '../../../limit-requests/_shared/limit-requests.test-support'
import { settingsAs } from '../_shared/platform-settings/platform-settings.test-support'

// Ticket #829: who waits for an answer, for the menu and Inicio of the backoffice.

const NOBODY = { count: 0, first: null }

beforeEach(async () => {
  await env.DB_GLOBAL.batch([
    env.DB_GLOBAL.prepare('DELETE FROM core_platform_setting'),
    env.DB_GLOBAL.prepare('DELETE FROM core_request'),
  ])
})

describe('who waits for an answer', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:companies-829-1 the %s counts a company once, with what it asked for first',
    async (role) => {
      const staff = await settingsAs(role)
      expect(await staff.pending()).toEqual({ companies: NOBODY, people: NOBODY })
      const { api } = await solBakery()
      await api.asked({ key: PLACES, asked: 10 })
      await api.asked({ key: PEOPLE, asked: 90 })

      expect(await staff.pending()).toEqual({
        companies: {
          count: 1,
          first: { name: 'Sol Bakery', key: PLACES, asked: 10, had: 3 },
        },
        people: NOBODY,
      })
    },
  )

  it('@id:companies-829-5 a person is apart from the companies', async () => {
    const staff = await settingsAs('support')
    const { owner } = await solBakery()
    await requestsOf(owner).asked({ key: OWNED, asked: 10 })

    expect(await staff.pending()).toMatchObject({
      companies: NOBODY,
      people: { count: 1, first: { key: OWNED, asked: 10 } },
    })
  })

  it('@id:companies-829-3 raising it to less than asked takes the company out', async () => {
    const staff = await settingsAs('support')
    const { company, api } = await solBakery()
    await api.asked({ key: PLACES, asked: 10 })
    const limits = await staff.limitsOf(`companies/${company.id}`)

    await staff.changed(limits.find(({ key }) => key === PLACES)?.id ?? '', { value: 8 })

    expect((await staff.pending()).companies).toEqual(NOBODY)
  })

  it('is only for the team', async () => {
    expect((await bo('/requests')).status).toBe(401)
  })
})
