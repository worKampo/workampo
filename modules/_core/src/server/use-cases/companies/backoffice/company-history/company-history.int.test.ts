import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { bo } from '../../../access/staff.test-support'
import { supportPerson } from '../../history/history.people.test-support'
import {
  historyCall,
  insertEntries,
  insertSupportEntry,
  minutesAgo,
} from '../../history/list-history/list-history.test-support'
import { addMember, ownCompany } from '../../units/units.test-support'
import {
  OWNED,
  PEOPLE,
  settingsAs,
  VIEWS,
} from '../platform-settings/_shared/platform-settings/platform-settings.test-support'

// Ticket #851: what happened in a company or with a person's limits, in their records of the backoffice.

describe('the history of a company in the backoffice', () => {
  it('@id:companies-851-4 it joins what its people and support did by date, with who of the team and why', async () => {
    const support = await settingsAs('support')
    const { company, owner } = await ownCompany('Northwind')
    const { company: other } = await ownCompany('Contoso')
    const nora = await supportPerson()
    const visit = (minutes: number, to = company) =>
      insertSupportEntry(to, { actorId: nora.userId, reason: 'Ticket 42', at: minutesAgo(minutes) })
    const target = { type: 'company' as const, id: company.id }
    const older = await visit(-20)
    const [renamed] = await insertEntries(company, [
      { at: minutesAgo(-30), actorId: owner.userId, action: 'core.company.renamed', target },
    ])
    const newer = await visit(-40)
    await visit(-50, other)

    const items = await support.historyOf(`companies/${company.id}`)

    expect(items.slice(0, 3)).toMatchObject([
      { id: newer, actor: { type: 'support' }, staff: { by: nora.name, reason: 'Ticket 42' } },
      { id: renamed, actor: { type: 'person', userId: owner.userId }, staff: null, setting: null },
      { id: older, staff: { by: nora.name } },
    ])
  })

  it('@id:companies-851-1 it says who changed its limits and why, and the company is not told', async () => {
    const support = await settingsAs('support')
    const { company, owner } = await ownCompany('Northwind')
    const { userId } = await addMember(company, { name: 'Bea', roles: [] })
    const { id } = await support.created({
      key: PEOPLE,
      companyId: company.id,
      value: 10,
      reason: 'Abren sede',
    })
    await support.remove(id, { reason: 'Ya cerró' })
    await support.created({ key: VIEWS, companyId: company.id, personId: userId, value: 40 })

    const items = await support.historyOf(`companies/${company.id}`)

    expect(items.filter(({ setting }) => setting)).toMatchObject([
      {
        target: { type: 'member', name: 'Bea' },
        setting: { key: VIEWS, step: { kind: 'created', after: 40 } },
      },
      {
        staff: { by: support.email, reason: 'Ya cerró' },
        setting: { key: PEOPLE, step: { kind: 'removed', before: 10 } },
      },
      {
        staff: { by: support.email, reason: 'Abren sede' },
        setting: { key: PEOPLE, step: { kind: 'created', after: 10 } },
      },
    ])
    const theirs = await (await historyCall({ token: owner.token, slug: company.slug }, {})).text()
    for (const secret of ['core.settings', 'Abren sede', support.email])
      expect(theirs).not.toContain(secret)
  })

  it('brings the last 50', async () => {
    const support = await settingsAs('support')
    const { company, owner } = await ownCompany('Northwind')
    const target = { type: 'company' as const, id: company.id }
    const ids = await insertEntries(
      company,
      Array.from({ length: 51 }, (_, index) => ({
        at: minutesAgo(index - 100),
        actorId: owner.userId,
        target,
      })),
    )

    const items = await support.historyOf(`companies/${company.id}`)

    expect(items.map(({ id }) => id)).toEqual(ids.slice(0, 50))
  })
})

describe("the history of a person's limits", () => {
  it('@id:companies-851-3 it says who changed them and why, and nothing of anyone else', async () => {
    const support = await settingsAs('support')
    const { owner } = await ownCompany('Northwind')
    const { owner: other } = await ownCompany('Contoso')
    await support.created({ key: OWNED, personId: other.userId, value: 7 })
    const { id } = await support.created({ key: OWNED, personId: owner.userId, value: 5 })
    await support.remove(id, { reason: 'Ya no lleva varias' })

    expect(await support.historyOf(`users/${owner.userId}`)).toMatchObject([
      {
        by: support.email,
        reason: 'Ya no lleva varias',
        setting: { key: OWNED, step: { kind: 'removed', before: 5 } },
      },
      { reason: 'Crecen', setting: { key: OWNED, step: { kind: 'created', after: 5 } } },
    ])
  })
})

it.each(['companies', 'users'])(
  'the history of %s is only for the team, and of one that is there',
  async (kind) => {
    const support = await settingsAs('support')

    expect((await bo(`/${kind}/nobody/history`)).status).toBe(401)
    await expectProblem(await support.askHistory(`${kind}/nobody`), {
      status: 404,
      code: 'companies.not_found',
    })
  },
)
