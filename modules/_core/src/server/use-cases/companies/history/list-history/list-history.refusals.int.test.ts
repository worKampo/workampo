import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { entriesOf, northwind } from '../history.test-support'
import {
  historyCall,
  historyPage,
  idsByPage,
  idsOf,
  insertEntries,
  minutesAgo,
} from './list-history.test-support'

// Ticket #595: a query that is not the contract's is a 400, and nothing asked in one company brings anything of
// another: its people, its units or its cursor.

const INVALID = { status: 400, code: 'companies.invalid_request' }
const NOTHING = { items: [], nextCursor: null }
const TWO_INSTANTS = '2026-12-01T10:00:00.000Z,2026-12-02T10:00:00.000Z'

const manyValues = (count: number) =>
  Array.from({ length: count }, (_, index) => `value-${index}`).join(',')

const REFUSED: [string, Record<string, string>][] = [
  ['a cursor that is not one', { cursor: 'not-a-cursor' }],
  ['a cursor of valid base64 with something else inside', { cursor: btoa('{"a":1}') }],
  ['a date that is not one', { 'f.from': 'yesterday' }],
  ['a day that does not exist', { 'f.to': '2026-02-30T00:00:00.000Z' }],
  ['a day without its time', { 'f.from': '2026-12-01' }],
  ['two starts', { 'f.from': TWO_INSTANTS }],
  ['two ends', { 'f.to': TWO_INSTANTS }],
  ['more than 100 values of one filter', { 'f.targetId': manyValues(101) }],
  ['a page size of zero', { pageSize: '0' }],
  ['a filter that does not exist', { 'f.reason': 'x' }],
  ['a page number', { page: '2' }],
  ['a sort by another field', { sort: 'action' }],
  ['a descending sort by another field', { sort: '-actorId' }],
]

// Two companies, each with three changes of its own admin on Sede Norte.
async function twoCompanies() {
  const made = [await northwind(), await northwind()] as const
  for (const { company, luis, tree } of made) {
    const norte = { id: tree.sedeNorte.id, name: 'Sede Norte' }
    await insertEntries(
      company,
      [5, 6, 7].map((minutes) => ({
        at: minutesAgo(minutes),
        actorId: luis.userId,
        target: { type: 'unit' as const, id: norte.id },
        direct: [norte],
      })),
    )
  }

  return made.map(({ company, luis, tree }) => ({
    company,
    luis,
    tree,
    caller: { token: luis.token, slug: company.slug },
  })) as [Made, Made]
}

type Northwind = Awaited<ReturnType<typeof northwind>>
type Made = Pick<Northwind, 'company' | 'luis' | 'tree'> & {
  caller: { token: string; slug: string }
}

describe('a query that is not the contract', () => {
  it.each(REFUSED)('@id:companies-595-6 %s is a 400', async (_, query) => {
    const { company, luis } = await northwind()

    await expectProblem(
      await historyCall({ token: luis.token, slug: company.slug }, { query }),
      INVALID,
    )
  })

  it('@id:companies-595-6 a cursor with one character changed never fails with a 500', async () => {
    const [{ caller }] = await twoCompanies()
    const cursor = (await historyPage(caller, { pageSize: '2' })).nextCursor ?? ''
    expect(cursor).not.toBe('')

    for (const tampered of [cursor.slice(1), cursor.slice(0, -3), `x${cursor}`, `${cursor}'--`])
      expect([200, 400]).toContain(
        (await historyCall(caller, { query: { cursor: tampered } })).status,
      )
  })
})

describe('the history of another company', () => {
  it('@id:companies-75-10 brings nothing by its people, its units or its address', async () => {
    const [mine, other] = await twoCompanies()

    for (const query of [
      { 'f.actorId': other.luis.userId },
      { 'f.targetId': other.tree.sedeNorte.id },
      { 'f.targetId': other.company.id },
      { 'f.unitId': other.tree.sedeNorte.id },
      { 'f.unitId': other.company.id },
    ])
      expect(await historyPage(mine.caller, query)).toEqual(NOTHING)
    await expectProblem(
      await historyCall({ token: mine.luis.token, slug: other.company.slug }, {}),
      { status: 404, code: 'companies.not_found' },
    )
    // Its own admin finds them, so the empty pages are about whose they are.
    const own = await historyPage(other.caller, { 'f.unitId': other.tree.sedeNorte.id })
    expect(own.items).toHaveLength(3)
  })

  it('@id:companies-75-10 a cursor of another company brings only entries of mine', async () => {
    const [mine, other] = await twoCompanies()
    const own = (await entriesOf(mine.company.id)).map((entry) => entry.id)
    const foreign = (await historyPage(other.caller, { pageSize: '1' })).nextCursor ?? ''
    expect(foreign).not.toBe('')

    const page = await historyPage(mine.caller, { cursor: foreign })

    expect(page.items.length).toBeGreaterThan(0)
    for (const id of idsOf(page)) expect(own).toContain(id)
    expect((await idsByPage(mine.caller, { pageSize: '2' })).flat().sort()).toEqual(own.sort())
  })
})
