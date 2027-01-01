import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { countChange } from '../../../_shared/rate-limit/company-change/company-change'
import { newSession } from '../../creation/create-company/create-company.test-support'
import { entriesOf, onlyEntry, unitNames } from '../../history/history.test-support'
import { addMember, insertUnit, ownCompany, rootOf } from '../../units/units.test-support'
import { firstStepsApi } from '../_shared/first-steps.test-support'

// Ticket #830: «Está bien así» of the structure, for a company that works in a single place.

const CONFIRMED = 'core.units.confirmed'
const confirmationsOf = async (tenantId: string) =>
  (await entriesOf(tenantId)).filter(({ action }) => action === CONFIRMED)
const unitsOf = async (tenantId: string) => {
  const rows = env.DB_SHARD_1.prepare('SELECT * FROM core_unit WHERE tenant_id = ?')

  return (await rows.bind(tenantId).all()).results
}

afterEach(() => {
  vi.useRealTimers()
})

describe('saying that the structure is right as it is', () => {
  it('@id:companies-830-3 the step is done for the whole company, with no unit changed and its entry', async () => {
    const { company, owner } = await ownCompany()
    const admin = await addMember(company, { roles: [{ role: 'admin' }] })
    const steps = firstStepsApi(company.slug)
    const before = await unitsOf(company.id)

    expect((await steps.confirmStructure(admin.token)).status).toBe(204)

    const done = await steps.done(owner.token)
    expect(done).toContain('organize_structure')
    expect(done).not.toContain('review_company')
    expect(await unitsOf(company.id)).toEqual(before)
    const entry = onlyEntry(await entriesOf(company.id), CONFIRMED)
    expect(entry).toMatchObject({
      actor_id: admin.userId,
      target_type: 'company',
      target_id: company.id,
      changes: [],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({ direct: [company.name], above: [] })
  })

  it('@id:companies-830-3 twice, or two administrators at once, leaves one entry', async () => {
    const { company, owner } = await ownCompany()
    const admin = await addMember(company, { roles: [{ role: 'admin' }] })
    const steps = firstStepsApi(company.slug)

    const answers = await Promise.all([
      steps.confirmStructure(owner.token),
      steps.confirmStructure(admin.token),
    ])
    answers.push(await steps.confirmStructure(admin.token))

    expect(answers.map(({ status }) => status)).toEqual([204, 204, 204])
    expect(await confirmationsOf(company.id)).toHaveLength(1)
  })

  it('a company that already has a unit gets no entry', async () => {
    const { company, owner } = await ownCompany()
    await insertUnit(company, { name: 'Sede Norte', kind: 'Sede', parent: rootOf(company) })

    expect((await firstStepsApi(company.slug).confirmStructure(owner.token)).status).toBe(204)

    expect(await confirmationsOf(company.id)).toEqual([])
  })

  it('what is said in another company does not count', async () => {
    const { company, owner } = await ownCompany()
    const other = await ownCompany()

    await firstStepsApi(other.company.slug).confirmStructure(other.owner.token)

    expect(await firstStepsApi(company.slug).done(owner.token)).toEqual([])
  })
})

describe('what is refused', () => {
  it('a member, a viewer or an administrator of one branch gets 403, and nothing is written', async () => {
    const { company } = await ownCompany()
    const sede = await insertUnit(company, {
      name: 'Sede Norte',
      kind: 'Sede',
      parent: rootOf(company),
    })
    const steps = firstStepsApi(company.slug)
    const people = [
      await addMember(company, { roles: [{ role: 'member' }] }),
      await addMember(company, { roles: [{ role: 'viewer' }] }),
      await addMember(company, { roles: [{ role: 'admin', unitId: sede.id }] }),
    ]

    for (const { token } of people)
      await expectProblem(await steps.confirmStructure(token), {
        status: 403,
        code: 'companies.forbidden',
      })

    expect(await confirmationsOf(company.id)).toEqual([])
  })

  it('someone outside gets 404, and without a session 401', async () => {
    const { company } = await ownCompany()
    const outsider = await newSession()
    const steps = firstStepsApi(company.slug)

    await expectProblem(await steps.confirmStructure(outsider.token), {
      status: 404,
      code: 'companies.not_found',
    })
    expect((await steps.confirmStructure()).status).toBe(401)
  })

  it('over the limit of changes, 429 and nothing is written', async () => {
    // The counters are per fixed window: Date is pinned mid-window, near the real time so the sessions stay valid.
    const windowMs = Number(env.RATE_LIMIT_WINDOW_SECONDS) * 1000
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Math.floor(Date.now() / windowMs) * windowMs + windowMs / 2)
    const { company, owner } = await ownCompany()
    const bindings = { RATE_LIMIT_CHANGES_PER_COMPANY: '1' }
    await countChange(env, {
      tenantId: company.id,
      area: 'units',
      limit: { perCompany: 1, windowSeconds: windowMs / 1000 },
    })

    await expectProblem(
      await firstStepsApi(company.slug, { bindings }).confirmStructure(owner.token),
      { status: 429, code: 'api.too_many_changes' },
    )

    expect(await confirmationsOf(company.id)).toEqual([])
  })
})
