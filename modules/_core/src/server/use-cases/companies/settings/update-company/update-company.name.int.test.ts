import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  COPIES_QUEUE,
  consume,
  DEAD_LETTER_QUEUE,
  reconcileCopies,
  T1,
} from '../../copies/_shared/copies.test-support'
import { captureLogs, companyRow, rootCopy } from '../../copies/_shared/copy-rows.test-support'
import { context, newSession } from '../../creation/create-company/create-company.test-support'
import {
  entriesOf,
  northwind,
  onlyEntry,
  unitNames,
  whileFailing,
} from '../../history/history.test-support'
import { page } from '../../units/units.test-support'
import { settingsApi } from './update-company.test-support'

// Ticket #303: the name of the company, its copy in the structure and its entry in the history.

const RENAMED = 'core.company.renamed'
const renamesOf = async (tenantId: string) =>
  (await entriesOf(tenantId)).filter(({ action }) => action === RENAMED)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('changing the name of the company', () => {
  it('@id:companies-303-1 it reaches the company and its structure, and its address and code stay', async () => {
    const { company, luis } = await northwind()
    const before = await (await context(luis.token, company.slug)).json<object>()
    const api = settingsApi(company.slug)

    const response = await api.update(luis.token, { name: '  Northwind Global ' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ name: 'Northwind Global', version: 2 })
    expect(await (await context(luis.token, company.slug)).json()).toEqual({
      ...before,
      name: 'Northwind Global',
      version: 2,
    })
    // Structure says it at once, before the copy arrives.
    const root = (await page(luis.token, company.slug)).items.find(({ isRoot }) => isRoot)
    expect(root?.name).toBe('Northwind Global')

    await consume(COPIES_QUEUE, api.sent)
    expect((await rootCopy(company.id))?.name).toBe('Northwind Global')
  })

  it('@id:companies-303-6 leaves one entry, with who, when and both names, however often its message arrives', async () => {
    const { company, luis } = await northwind()
    const api = settingsApi(company.slug)

    await api.update(luis.token, { name: 'Northwind Global' })
    for (let times = 0; times < 2; times++) await consume(COPIES_QUEUE, api.sent)

    const entry = onlyEntry(await entriesOf(company.id), RENAMED)
    expect(entry).toMatchObject({
      actor_id: luis.userId,
      target_type: 'company',
      target_id: company.id,
      changes: [{ field: 'name', type: 'text', before: company.name, after: 'Northwind Global' }],
      consequences: [],
      created_at: (await companyRow(company.id))?.updated_at,
    })
    expect(entry.request_id).toBeTruthy()
    expect(unitNames(entry)).toEqual({ direct: ['Northwind Global'], above: [] })
  })

  it('@id:companies-303-6 the same name again writes nothing', async () => {
    const { company, luis } = await northwind()
    const before = await companyRow(company.id)
    const api = settingsApi(company.slug)

    expect((await api.update(luis.token, { name: company.name })).status).toBe(200)

    expect(await companyRow(company.id)).toEqual(before)
    expect(api.sent).toEqual([])
  })

  it('@id:companies-303-6 two changes in a row whose messages arrive swapped leave both entries and the last name', async () => {
    const { company, luis } = await northwind()
    const api = settingsApi(company.slug)

    await api.update(luis.token, { name: 'Northwind A' })
    await api.update(luis.token, { name: 'Northwind B' })
    await consume(COPIES_QUEUE, api.sent.toReversed())

    expect((await rootCopy(company.id))?.name).toBe('Northwind B')
    const changes = (await renamesOf(company.id)).map(({ changes: [change] }) => [
      change?.before,
      change?.after,
    ])
    expect(changes).toEqual([
      [company.name, 'Northwind A'],
      ['Northwind A', 'Northwind B'],
    ])
  })

  it('@id:companies-303-6 two changes at once: each entry starts where the one before ended', async () => {
    const { company, luis, owner } = await northwind()
    const api = settingsApi(company.slug)

    const answers = await Promise.all([
      api.update(luis.token, { name: 'Northwind A' }),
      api.update(owner.token, { name: 'Northwind B' }),
    ])
    await consume(COPIES_QUEUE, api.sent)

    expect(answers.map(({ status }) => status)).toEqual([200, 200])
    const [first, second] = (await renamesOf(company.id)).map(({ changes: [change] }) => change)
    expect(first?.before).toBe(company.name)
    expect(second?.before).toBe(first?.after)
    expect((await companyRow(company.id))?.name).toBe(second?.after)
    expect((await rootCopy(company.id))?.name).toBe(second?.after)
  })

  it('@id:companies-303-6 with the queue down, the copy and the entry are written at once', async () => {
    const { company, luis } = await northwind()
    const logs = captureLogs()
    const api = settingsApi(company.slug, { fail: true })

    expect((await api.update(luis.token, { name: 'Northwind Global' })).status).toBe(200)

    expect(logs.events()).toContainEqual(
      expect.objectContaining({ event: 'copies.send_failed', kind: 'company' }),
    )
    expect(logs.text()).not.toContain('Northwind Global')
    logs.restore()
    expect((await rootCopy(company.id))?.name).toBe('Northwind Global')
    expect(await renamesOf(company.id)).toHaveLength(1)
  })

  it('@id:companies-303-6 with the queue and the shard down, the entry comes with the daily reconcile', async () => {
    const { company, luis } = await northwind()
    const logs = captureLogs()
    const api = settingsApi(company.slug, { fail: true })

    await whileFailing(
      { write: 'UPDATE ON core_unit', when: `OLD.tenant_id = '${company.id}'` },
      async () => {
        expect((await api.update(luis.token, { name: 'Northwind Global' })).status).toBe(200)
      },
    )
    expect(logs.text()).not.toContain('Northwind Global')
    logs.restore()
    expect(await renamesOf(company.id)).toEqual([])

    await reconcileCopies(env)

    expect((await rootCopy(company.id))?.name).toBe('Northwind Global')
    expect(await renamesOf(company.id)).toHaveLength(1)
  })

  it('@id:companies-303-6 a message that ran out of retries leaves its entry with the daily reconcile', async () => {
    const { company, luis } = await northwind()
    const api = settingsApi(company.slug)
    await api.update(luis.token, { name: 'Northwind Global' })
    await consume(DEAD_LETTER_QUEUE, api.sent)
    expect(await renamesOf(company.id)).toEqual([])

    await reconcileCopies(env)

    expect((await rootCopy(company.id))?.name).toBe('Northwind Global')
    expect(await renamesOf(company.id)).toHaveLength(1)
  })

  it('@id:companies-303-1 a company whose date is ahead of the clock is renamed too', async () => {
    const { company, luis } = await northwind()
    await env.DB_GLOBAL.prepare('UPDATE core_company SET updated_at = ? WHERE id = ?')
      .bind(T1, company.id)
      .run()
    const api = settingsApi(company.slug)

    await api.update(luis.token, { name: 'Northwind Global' })
    await consume(COPIES_QUEUE, api.sent)

    expect((await companyRow(company.id))?.updated_at).toBe('2099-01-01T00:00:00.001Z')
    expect((await rootCopy(company.id))?.name).toBe('Northwind Global')
  })
})

describe('what is refused', () => {
  it('@id:companies-303-3 a name the creation of a company would refuse, or anything else in the body', async () => {
    const { company, luis } = await northwind()
    const before = await companyRow(company.id)
    const api = settingsApi(company.slug)

    for (const body of [
      {},
      { name: '' },
      { name: '   ' },
      { name: 'a'.repeat(81) },
      { name: 7 },
      { name: 'Northwind Global', slug: 'other' },
    ])
      await expectProblem(await api.update(luis.token, body), {
        status: 400,
        code: 'companies.invalid_request',
      })

    expect(await companyRow(company.id)).toEqual(before)
    expect(api.sent).toEqual([])
  })
})

describe('the limit of changes', () => {
  // The counters are per fixed window: Date is pinned mid-window, near the real time so the sessions stay valid.
  beforeEach(() => {
    const windowMs = Number(env.RATE_LIMIT_WINDOW_SECONDS) * 1000
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Math.floor(Date.now() / windowMs) * windowMs + windowMs / 2)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('over it, 429 and nothing changes; the same name and a refusal do not count', async () => {
    const { company, luis } = await northwind()
    const outsider = await newSession()
    const api = settingsApi(company.slug, { bindings: { RATE_LIMIT_CHANGES_PER_COMPANY: '1' } })

    expect((await api.update(luis.token, { name: company.name })).status).toBe(200)
    expect((await api.update(outsider.token, { name: 'Ajena' })).status).toBe(404)
    expect((await api.update(luis.token, { name: 'Northwind A' })).status).toBe(200)
    await expectProblem(await api.update(luis.token, { name: 'Northwind B' }), {
      status: 429,
      code: 'api.too_many_changes',
    })

    expect((await companyRow(company.id))?.name).toBe('Northwind A')
  })
})
