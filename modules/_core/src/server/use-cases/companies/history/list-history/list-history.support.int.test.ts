import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { SETTING_ACTIONS } from '#domain/companies/platform-settings/setting-history/setting-history'
import type { Company } from '../../units/units.test-support'
import { supportPerson } from '../history.people.test-support'
import { northwind } from '../history.test-support'
import {
  historyCall,
  historyPage,
  idsByPage,
  idsOf,
  insertEntries,
  insertSupportEntry,
  minutesAgo,
} from './list-history.test-support'

// Ticket #595, E4: what support did is in its place by date, as support's and nothing else: neither who it was nor
// why, whatever is asked.

const REASON = 'Ticket de soporte 42: no carga la estructura'

// The company of the examples with `count` changes of Luis, one a minute, the newest first.
async function withSupport(count: number) {
  const { company, luis, owner } = await northwind()
  const staff = await supportPerson()
  const mine = await insertEntries(
    company,
    Array.from({ length: count }, (_, index) => ({
      at: minutesAgo(10 + index),
      actorId: luis.userId,
      target: { type: 'company' as const, id: company.id },
    })),
  )
  const caller = { token: owner.token, slug: company.slug }

  return { company, luis, staff, mine, caller }
}

const entered = (company: Company, by: { userId: string; at: string; id?: string }) =>
  insertSupportEntry(company, { actorId: by.userId, reason: REASON, ...by })

describe('what support did', () => {
  it('@id:companies-595-5 it comes as support, with no person and no reason anywhere', async () => {
    const { company, staff, caller } = await withSupport(1)
    const at = minutesAgo(5)
    const id = await entered(company, { userId: staff.userId, at })

    const response = await historyCall(caller, {})

    expect(response.status).toBe(200)
    const body = await response.text()
    for (const secret of [staff.userId, staff.name, staff.email, REASON, 'reason'])
      expect(body).not.toContain(secret)
    expect(JSON.parse(body).items.find((item: { id: string }) => item.id === id)).toEqual({
      id,
      createdAt: at,
      action: 'core.support.entered',
      area: 'support',
      actor: { type: 'support' },
      target: { type: 'company', id: company.id, name: company.name },
      changes: [],
      consequences: [],
      units: [],
      undoes: null,
    })
  })

  it('@id:companies-595-5 what it did to a person or a unit names them as they are in the company', async () => {
    const { owner, company, luis, tree } = await northwind()
    const { userId: actorId } = await supportPerson()
    const act = (target: { type: 'member' | 'unit'; id: string }, minutes: number) =>
      insertSupportEntry(company, { actorId, reason: REASON, at: minutesAgo(minutes), target })
    await act({ type: 'member', id: luis.userId }, 5)
    await act({ type: 'unit', id: tree.sedeSur.id }, 6)

    const caller = { token: owner.token, slug: company.slug }
    const { items } = await historyPage(caller, { 'f.area': 'support' })

    expect(items.map((item) => item.target)).toEqual([
      { type: 'member', userId: luis.userId, name: 'Luis', state: 'member' },
      { type: 'unit', id: tree.sedeSur.id, name: 'Sede Sur', isRoot: false },
    ])
  })

  it("@id:companies-595-5 filtering «Quién» by the person's real id finds none of it", async () => {
    const { company, luis, staff, mine, caller } = await withSupport(1)
    await entered(company, { userId: staff.userId, at: minutesAgo(5) })

    const alone = await historyPage(caller, { 'f.actorId': staff.userId })
    const withLuis = await historyPage(caller, { 'f.actorId': `${staff.userId},${luis.userId}` })

    expect(alone).toEqual({ items: [], nextCursor: null })
    expect(idsOf(withLuis)).toEqual(mine)
  })

  it('@id:companies-595-5 «Quién: soporte» and «Área: soporte» bring only it, and join other values', async () => {
    const { company, luis, staff, mine, caller } = await withSupport(1)
    const id = await entered(company, { userId: staff.userId, at: minutesAgo(5) })

    for (const query of [{ 'f.actorId': 'support' }, { 'f.area': 'support' }])
      expect(idsOf(await historyPage(caller, query))).toEqual([id])
    for (const query of [
      { 'f.actorId': `support,${luis.userId}` },
      { 'f.area': 'support,core.units' },
    ])
      expect(idsOf(await historyPage(caller, query))).toEqual([id, ...mine])
    // Each filter must hold: nothing of support is Luis's, in Equipo or of another area.
    for (const query of [
      { 'f.actorId': luis.userId, 'f.area': 'support' },
      { 'f.actorId': 'support', 'f.area': 'core.units' },
    ])
      expect(idsOf(await historyPage(caller, query))).toEqual([])
    expect(idsOf(await historyPage(caller, { 'f.area': 'core.units' }))).toEqual(mine)
  })

  it('@id:companies-828-6 a change of its limits is in no list, and its record is not there', async () => {
    const { company, staff, mine, caller } = await withSupport(1)
    const ids = await Promise.all(
      Object.values(SETTING_ACTIONS).map((action) =>
        insertSupportEntry(company, {
          actorId: staff.userId,
          reason: REASON,
          at: minutesAgo(5),
          action,
        }),
      ),
    )

    expect(idsOf(await historyPage(caller))).not.toEqual(expect.arrayContaining(ids))
    expect(idsOf(await historyPage(caller))).toEqual(expect.arrayContaining(mine))
    expect(idsOf(await historyPage(caller, { 'f.area': 'support' }))).toEqual([])
    for (const id of ids)
      await expectProblem(await historyCall(caller, { path: `/${id}` }), {
        status: 404,
        code: 'companies.not_found',
      })
  })

  it('@id:companies-595-5 it is in its place by date across the pages, both ways', async () => {
    const { company, staff, mine, caller } = await withSupport(6)
    const byStaff = (minutes: number) =>
      entered(company, { userId: staff.userId, at: minutesAgo(minutes) })
    // Between the third and the fourth of Luis's, at a page boundary; and three in a row before all of them.
    const between = await byStaff(12.5)
    const oldest = [await byStaff(30), await byStaff(31), await byStaff(32)]
    const expected = [...mine.slice(0, 3), between, ...mine.slice(3), ...oldest]
    const query = { pageSize: '3', 'f.to': minutesAgo(9) }

    const down = await idsByPage(caller, query)
    const up = await idsByPage(caller, { ...query, sort: 'createdAt' })

    expect(down.map((page) => page.length)).toEqual([3, 3, 3, 1])
    expect(down.flat()).toEqual(expected)
    expect(up.flat()).toEqual([...expected].reverse())
  })

  it('@id:companies-595-5 at the same instant as others, a page boundary neither loses nor repeats it', async () => {
    const { company, luis, staff, caller } = await withSupport(1)
    const at = minutesAgo(20)
    const ids = Array.from({ length: 5 }, (_, index) => `0000000${index}-${crypto.randomUUID()}`)
    const target = { type: 'company' as const, id: company.id }
    const [first, second, third, fourth, fifth] = ids as [string, string, string, string, string]
    await insertEntries(
      company,
      [first, third, fifth].map((id) => ({ id, at, actorId: luis.userId, target })),
    )
    for (const id of [second, fourth]) await entered(company, { userId: staff.userId, at, id })

    for (const pageSize of ['1', '2', '3']) {
      const query = { pageSize, 'f.to': minutesAgo(19) }
      expect((await idsByPage(caller, query)).flat()).toEqual([...ids].reverse())
      expect((await idsByPage(caller, { ...query, sort: 'createdAt' })).flat()).toEqual(ids)
    }
  })
})
