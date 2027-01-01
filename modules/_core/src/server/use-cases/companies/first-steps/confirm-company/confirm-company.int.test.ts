import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { countChange } from '../../../_shared/rate-limit/company-change/company-change'
import { companyRow } from '../../copies/_shared/copy-rows.test-support'
import { context, newSession } from '../../creation/create-company/create-company.test-support'
import { entriesOf, northwind, onlyEntry, unitNames } from '../../history/history.test-support'
import { settingsApi } from '../../settings/update-company/update-company.test-support'
import { addMember, ownCompany } from '../../units/units.test-support'
import { firstStepsApi } from '../_shared/first-steps.test-support'

// Ticket #361: «Está bien así», the company reviewed with no change.

const CONFIRMED = 'core.company.confirmed'
const confirmationsOf = async (tenantId: string) =>
  (await entriesOf(tenantId)).filter(({ action }) => action === CONFIRMED)

afterEach(() => {
  vi.useRealTimers()
})

describe('saying that the company is right as it is', () => {
  it('@id:companies-361-6 the step is done for the whole company, with no datum changed and its entry', async () => {
    const { company, owner, luis } = await northwind()
    const steps = firstStepsApi(company.slug)
    const state = async () => ({
      row: await companyRow(company.id),
      context: await (await context(owner.token, company.slug)).json(),
    })
    const before = await state()

    expect((await steps.confirm(luis.token)).status).toBe(204)

    expect(await steps.done(owner.token)).toContain('review_company')
    expect(await state()).toEqual(before)
    const entry = onlyEntry(await entriesOf(company.id), CONFIRMED)
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'company',
      target_id: company.id,
      changes: [],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({ direct: [company.name], above: [] })
  })

  it('@id:companies-361-9 twice, or two administrators at once, leaves one entry', async () => {
    const { company, owner, luis } = await northwind()
    const steps = firstStepsApi(company.slug)

    const answers = await Promise.all([steps.confirm(owner.token), steps.confirm(luis.token)])
    answers.push(await steps.confirm(luis.token))

    expect(answers.map(({ status }) => status)).toEqual([204, 204, 204])
    expect(await confirmationsOf(company.id)).toHaveLength(1)
  })

  it('a company already reviewed by a change gets no entry', async () => {
    const { company, owner } = await ownCompany()
    const steps = firstStepsApi(company.slug)
    await settingsApi(company.slug).update(owner.token, { defaultLanguage: 'en' })

    expect((await steps.confirm(owner.token)).status).toBe(204)

    expect(await confirmationsOf(company.id)).toEqual([])
  })
})

describe('what is refused', () => {
  it('@id:companies-361-6 a member, a viewer or an administrator of one branch gets 403, and nothing is written', async () => {
    const { company, tree, owner } = await northwind()
    const steps = firstStepsApi(company.slug)
    const people = [
      await addMember(company, { roles: [{ role: 'member' }] }),
      await addMember(company, { roles: [{ role: 'viewer' }] }),
      await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }] }),
    ]

    for (const { token } of people)
      await expectProblem(await steps.confirm(token), { status: 403, code: 'companies.forbidden' })

    expect(await steps.done(owner.token)).not.toContain('review_company')
    expect(await confirmationsOf(company.id)).toEqual([])
  })

  it('someone outside gets 404, and without a session 401', async () => {
    const { company } = await ownCompany()
    const outsider = await newSession()
    const steps = firstStepsApi(company.slug)

    await expectProblem(await steps.confirm(outsider.token), {
      status: 404,
      code: 'companies.not_found',
    })
    expect((await steps.confirm()).status).toBe(401)
  })

  it('over the limit of changes, 429 and nothing is written', async () => {
    // The counters are per fixed window: Date is pinned mid-window, near the real time so the sessions stay valid.
    const windowMs = Number(env.RATE_LIMIT_WINDOW_SECONDS) * 1000
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Math.floor(Date.now() / windowMs) * windowMs + windowMs / 2)
    const { company, owner } = await ownCompany()
    const bindings = { RATE_LIMIT_CHANGES_PER_COMPANY: '1' }
    // The one change allowed is spent: a real one would leave the company reviewed.
    await countChange(env, {
      tenantId: company.id,
      area: 'settings',
      limit: { perCompany: 1, windowSeconds: windowMs / 1000 },
    })

    await expectProblem(await firstStepsApi(company.slug, { bindings }).confirm(owner.token), {
      status: 429,
      code: 'api.too_many_changes',
    })

    expect(await confirmationsOf(company.id)).toEqual([])
  })
})
