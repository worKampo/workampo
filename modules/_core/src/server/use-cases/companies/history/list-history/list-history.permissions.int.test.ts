import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession } from '../../creation/create-company/create-company.test-support'
import { addMember, type Company, type Person } from '../../units/units.test-support'
import { entriesOf, northwind } from '../history.test-support'
import { historyCall, historyPage, idsOf } from './list-history.test-support'

// Ticket #595, E5 and E7: the history is read with core.history.view on the root, checked before the query, and
// nothing changes an entry.

const FORBIDDEN = { status: 403, code: 'companies.forbidden' }
const MALFORMED = [
  { cursor: 'not-a-cursor' },
  { 'f.from': 'yesterday' },
  { 'f.nope': 'x' },
  { page: '2' },
  { sort: 'name' },
]

// The same 403 with no query, with filters and with a malformed query.
async function expectForbidden({ token }: Person, { slug }: Company) {
  await expectProblem(await historyCall({ token, slug }, {}), FORBIDDEN)
  for (const query of [{ 'f.area': 'core.units' }, ...MALFORMED])
    await expectProblem(await historyCall({ token, slug }, { query }), FORBIDDEN)
}

describe('who reads the history', () => {
  it.fails('@id:companies-595-1 an admin only of Sede Norte gets 403, whatever they ask for', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    await expectForbidden(admin, company)
    const query = { 'f.unitId': tree.sedeNorte.id }
    await expectProblem(
      await historyCall({ token: admin.token, slug: company.slug }, { query }),
      FORBIDDEN,
    )
  })

  it.fails('@id:companies-595-1 an admin of every site, without the root, gets 403 too', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [
        { role: 'viewer' },
        { role: 'admin', unitId: tree.sedeNorte.id },
        { role: 'admin', unitId: tree.sedeSur.id },
        { role: 'admin', unitId: tree.finanzas.id },
      ],
    })

    await expectForbidden(admin, company)
  })

  for (const role of ['member', 'viewer'])
    it.fails(`@id:companies-595-1 a ${role} of the root gets 403`, async () => {
      const { company } = await northwind()

      await expectForbidden(await addMember(company, { roles: [{ role }] }), company)
    })

  it.fails('@id:companies-595-1 the owner and an admin of the root get the changes of every site', async () => {
    const { company, tree, owner, luis, units } = await northwind()
    for (const unit of [tree.almacenNorte, tree.almacenSur, tree.finanzas])
      expect((await units.update(unit.id, { name: `Otra ${unit.id}` })).status).toBe(200)
    const stored = (await entriesOf(company.id)).map((entry) => entry.id)
    expect(stored).toHaveLength(5)

    for (const { token } of [owner, luis]) {
      const page = await historyPage({ token, slug: company.slug })
      expect(idsOf(page).sort()).toEqual([...stored].sort())
      expect(page.nextCursor).toBeNull()
    }
  })

  it.fails('@id:companies-595-1 someone outside the company gets the 404 of any other company route', async () => {
    const { company, owner } = await northwind()
    const { token } = await newSession()

    for (const query of [{}, ...MALFORMED])
      await expectProblem(await historyCall({ token, slug: company.slug }, { query }), {
        status: 404,
        code: 'companies.not_found',
      })
    // The owner reaches it, so the 404s are about who asks.
    await historyPage({ token: owner.token, slug: company.slug })
  })

  it.fails('@id:companies-74-3 an admin only of Sede Norte does not see the history, not even of their own changes', async () => {
    const { company, tree, luis } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    const query = { 'f.actorId': admin.userId }
    await expectProblem(
      await historyCall({ token: admin.token, slug: company.slug }, { query }),
      FORBIDDEN,
    )
    await historyPage({ token: luis.token, slug: company.slug }, query)
  })
})

describe('changing an entry', () => {
  it.fails('@id:companies-595-2 no method on the history or on one entry changes or deletes it', async () => {
    const { company, owner } = await northwind()
    const caller = { token: owner.token, slug: company.slug }
    const before = await entriesOf(company.id)
    const [entry] = idsOf(await historyPage(caller))

    for (const path of ['', `/${entry}`])
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'])
        expect((await historyCall(caller, { method, path })).status, `${method} ${path}`).toBe(404)

    expect(before).toHaveLength(2)
    expect(await entriesOf(company.id)).toEqual(before)
  })
})
