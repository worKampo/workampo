import { expectProblem } from '@workampo/server/testing/api-requests'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { ownCompany } from '../../units/units.test-support'
import {
  ago,
  DAY,
  type Invitation,
  invitationRows,
  invitationsApi,
  itemFor,
  setInvitation,
} from '../_shared/invitations-api.test-support'

// Ticket #411: GET /api/t/:slug/invitations/limit, what the form needs to warn before sending.

const WINDOW_SECONDS = 1800

// The invitations are counted per fixed window: Date is pinned in the middle of one, near the real time, so its end never
// falls between creating and reading.
beforeEach(() => {
  const windowMs = WINDOW_SECONDS * 1000
  const now = Date.now()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Math.floor(now / windowMs) * windowMs + windowMs / 2)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('how many people can still be invited', () => {
  it('@id:companies-411-38 says the amounts, the period and what is left of it, the cancelled ones counted', async () => {
    const { owner, company } = await ownCompany('Northwind Logistics')
    const api = invitationsApi({ token: owner.token, company }, { limit: 3, wait: WINDOW_SECONDS })
    const limit = async () => (await api.readLimit()).json()
    const amounts = { perRequest: 50, perCompany: 3, windowSeconds: WINDOW_SECONDS }
    expect(await limit()).toMatchObject({ ...amounts, remaining: 3, people: { used: 1 } })

    const created = await api.create([itemFor(company.id), itemFor(company.id, { name: 'luis' })])
    const [first] = (await created.json<{ items: Invitation[] }>()).items
    expect((await api.cancel(first?.id ?? '')).status).toBe(204)
    expect(await limit()).toMatchObject({ ...amounts, remaining: 1, people: { used: 2 } })

    // The limit may be lowered below what is already invited.
    const lowered = invitationsApi(
      { token: owner.token, company },
      { limit: 1, wait: WINDOW_SECONDS },
    )
    expect(await (await lowered.readLimit()).json()).toMatchObject({ remaining: 0 })

    for (const { id } of await invitationRows(company))
      await setInvitation(company, { id, created_at: ago(2 * DAY) })
    expect(await limit()).toMatchObject({ ...amounts, remaining: 3 })
  })

  it('@id:companies-411-38 only whoever may invite somewhere is told', async () => {
    const { company, bea, luis } = await northwindWithPeople()

    expect((await invitationsApi({ token: bea.token, company }).readLimit()).status).toBe(200)
    await expectProblem(await invitationsApi({ token: luis.token, company }).readLimit(), {
      status: 403,
      code: 'companies.forbidden',
    })
  })
})
