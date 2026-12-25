import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addMember, insertUnit, rootOf, unitsApi } from '../units/units.test-support'
import {
  apiOf,
  listed,
  namesOf,
  northwindViews,
  savedView,
  stateOf,
  UNITS,
} from './views.test-support'

// Ticket #356: the changes of the views count in the company's limit, in an area of their own (`views`), and the last
// used view in another (`view_choices`), so moving between views never uses up the saving of one.

const OVER = { status: 429, code: 'api.too_many_changes' }
const LAST = { table: UNITS, view: 'off' }

// The counters are per fixed window: Date is pinned mid-window, near the real time so the sessions stay valid.
beforeEach(() => {
  const windowMs = Number(env.RATE_LIMIT_WINDOW_SECONDS) * 1000
  const now = Date.now()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Math.floor(now / windowMs) * windowMs + windowMs / 2)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('the limit of changes of the views', () => {
  it('@id:companies-356-1 over it, saving, changing and deleting are a 429 with nothing changed', async () => {
    const { api, owner, company } = await northwindViews()
    const view = await savedView(api, { name: 'Mis almacenes' })
    const over = apiOf(owner, company, { changes: 1 })

    for (const refused of [
      await over.create({ table: UNITS, name: 'Otra', state: stateOf() }),
      await over.update(view.id, { name: 'Otra' }),
      await over.remove(view.id),
    ]) {
      expect(Number(refused.headers.get('Retry-After'))).toBeGreaterThan(0)
      await expectProblem(refused, OVER)
    }
    expect((await listed(api)).items).toEqual([view])
  })

  it('@id:companies-356-3 a name another view holds is refused without counting', async () => {
    const { api, owner, company } = await northwindViews()
    const view = await savedView(api, { name: 'Mis almacenes' })
    await savedView(api, { name: 'Sedes' })
    // What the two views already counted, and one more change.
    const last = apiOf(owner, company, { changes: 3 })

    await expectProblem(await last.update(view.id, { name: 'sedes' }), {
      status: 409,
      code: 'companies.view_name_taken',
    })

    expect((await last.update(view.id, { name: 'Almacenes' })).status).toBe(200)
    await expectProblem(await last.update(view.id, { name: 'Otra' }), OVER)
  })

  it('@id:companies-356-1 it is one for the whole company, and another company has its own', async () => {
    const [mine, other] = [
      await northwindViews({ changes: 1 }),
      await northwindViews({ changes: 1 }),
    ]
    const bea = await addMember(mine.company, { roles: [{ role: 'viewer' }] })
    await savedView(mine.api, { name: 'Una' })

    const hers = apiOf(bea, mine.company, { changes: 1 })
    await expectProblem(await hers.create({ table: UNITS, name: 'Una', state: stateOf() }), OVER)

    await savedView(other.api, { name: 'Una' })
  })

  it('@id:companies-356-6 the last used view has a limit of its own, apart from the saved views', async () => {
    const { api } = await northwindViews({ changes: 1 })

    expect((await api.use(LAST)).status).toBe(204)
    await savedView(api, { name: 'Una' })

    await expectProblem(await api.use({ ...LAST, view: 'active' }), OVER)
    expect((await listed(api)).last).toBe('off')
  })

  it('@id:companies-356-1 the changes of the structure do not use up the ones of the views', async () => {
    const { owner, company, api } = await northwindViews({ changes: 1 })
    const unit = await insertUnit(company, { name: 'Sur', kind: 'Sede', parent: rootOf(company) })
    const renamed = await unitsApi(owner.token, company.slug).update(unit.id, { name: 'Norte' })
    expect(renamed.status).toBe(200)

    await savedView(api, { name: 'Una' })

    expect(await namesOf(api)).toEqual(['Una'])
  })
})
