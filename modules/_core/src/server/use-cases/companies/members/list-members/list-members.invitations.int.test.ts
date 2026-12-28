import { describe, expect, it } from 'vitest'
import {
  addAccess,
  age,
  type Caller,
  emailFor,
  type Invitation,
  invitationsApi,
  inviteOne,
  itemFor,
  tokenOf,
} from '../../invitations/_shared/invitations-api.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { askMembers, setMember } from './list-members.test-support'

// Ticket #411: `GET /api/t/:slug/members` lists members and invitations together.

type Item = {
  id: string
  type: 'member' | 'invitation'
  userId: string | null
  name: string | null
  email: string
  avatarKey: string | null
  status: 'active' | 'suspended' | 'invited'
  access: { roleKey: string; unit: { id: string; name: string; isRoot: boolean } } | null
  accesses: number
  invitation: null | { expiresAt: string; invitedBy: { userId: string; name: string } | null }
}
type Page = {
  items: Item[]
  total: number
  counts: { role?: Record<string, number>; state?: Record<string, number> }
}

async function list({ token, company }: Caller, query: Record<string, string> = {}) {
  const response = await askMembers({ token, company, query })
  expect(response.status).toBe(200)

  return response.json<Page>()
}

const emails = (page: Page) => page.items.map((item) => item.email)
const invitedIn = (page: Page) => page.items.filter((item) => item.type === 'invitation')
const figures = (counts: Record<string, number> | undefined, keys: string[]) =>
  keys.map((key) => counts?.[key] ?? 0)

// Northwind, its five people and three invitations: one pending in Almacén Norte, one expired in Sede Sur and one
// pending in Finanzas, as administrator.
async function world() {
  const northwind = await northwindWithPeople()
  const { owner, company, tree, bea } = northwind
  const asOwnerToken = { token: owner.token, company }
  const norte = await inviteOne(asOwnerToken, itemFor(tree.almacenNorte.id, { name: 'nora' }))
  const sur = await inviteOne(asOwnerToken, itemFor(tree.sedeSur.id, { name: 'saul' }))
  const finanzas = await inviteOne(
    asOwnerToken,
    itemFor(tree.finanzas.id, { name: 'fabio', roleKey: 'admin' }),
  )
  await age(company, { id: sur.id, days: 8 })

  return {
    ...northwind,
    asOwnerToken,
    asBeaToken: { token: bea.token, company },
    norte,
    sur,
    finanzas,
  }
}

describe('the invitations in the list of Equipo', () => {
  it('@id:companies-411-23 come with the members, each saying what it is', async () => {
    const { asOwnerToken, tree, owner, norte } = await world()

    const page = await list(asOwnerToken)

    expect(page.total).toBe(8)
    expect(page.items.find((item) => item.id === norte.id)).toEqual({
      id: norte.id,
      type: 'invitation',
      userId: null,
      name: null,
      email: norte.email,
      avatarKey: null,
      status: 'invited',
      access: {
        roleKey: 'member',
        unit: { id: tree.almacenNorte.id, name: 'Almacén Norte', isRoot: false },
      },
      accesses: 1,
      hasAccessOutside: false,
      invitation: {
        altKey: norte.altKey,
        expiresAt: norte.expiresAt,
        invitedBy: { userId: owner.userId, name: expect.any(String) },
      },
    })
    expect(page.items.find((item) => item.userId === owner.userId)).toMatchObject({
      id: owner.userId,
      type: 'member',
      status: 'active',
      invitation: null,
    })
  })

  it('@id:companies-411-29 the list carries no token nor link', async () => {
    const { asOwnerToken, norte, finanzas } = await world()

    const response = await askMembers(asOwnerToken)

    expect(response.status).toBe(200)
    const body = await response.text()
    expect(body).toContain(norte.email)
    for (const invitation of [norte, finanzas]) expect(body).not.toContain(tokenOf(invitation))
    expect(body).not.toContain('/invite/')
  })

  it('@id:companies-411-8 an expired invitation is still in the list, with when it expired', async () => {
    const { asOwnerToken, sur } = await world()

    const row = (await list(asOwnerToken)).items.find((item) => item.id === sur.id)

    expect(row).toMatchObject({ status: 'invited' })
    expect(Date.parse(row?.invitation?.expiresAt ?? '')).toBeLessThan(Date.now())
  })

  it('@id:companies-411-4 a cancelled invitation is out of the list and of the figures', async () => {
    const { asOwnerToken, norte } = await world()
    expect((await list(asOwnerToken)).counts.state).toMatchObject({ invited: 3 })

    expect((await invitationsApi(asOwnerToken).cancel(norte.id)).status).toBe(204)

    const after = await list(asOwnerToken)
    expect(emails(after)).not.toContain(norte.email)
    expect(after.total).toBe(7)
    expect(after.counts.state).toMatchObject({ invited: 2 })
  })

  it('@id:companies-411-23 filtering by state finds each, and the filters add up', async () => {
    const { asOwnerToken, company, luis, norte, sur, finanzas } = await world()
    await setMember(company, { memberId: luis.memberId, status: 'suspended' })
    const invited = [norte.email, sur.email, finanzas.email].sort()

    expect(emails(await list(asOwnerToken, { 'f.state': 'invited' })).sort()).toEqual(invited)
    expect((await list(asOwnerToken, { 'f.state': 'suspended' })).total).toBe(1)
    expect((await list(asOwnerToken, { 'f.state': 'active' })).total).toBe(4)
    expect((await list(asOwnerToken, { 'f.state': 'active,invited' })).total).toBe(7)
    const admins = await list(asOwnerToken, { 'f.state': 'invited', 'f.role': 'admin' })
    expect(emails(admins)).toEqual([finanzas.email])
  })

  it('@id:companies-411-23 the figures count invitations by state and by the role they will have, whatever is filtered', async () => {
    const { asOwnerToken } = await world()
    const queries: Record<string, string>[] = [{}, { 'f.state': 'invited' }, { q: 'nora' }]

    for (const query of queries) {
      const { counts } = await list(asOwnerToken, query)
      expect(figures(counts.state, ['active', 'suspended', 'invited'])).toEqual([5, 0, 3])
      expect(figures(counts.role, ['owner', 'admin', 'member', 'viewer', 'none'])).toEqual([
        1, 3, 3, 1, 0,
      ])
    }
  })

  it('@id:companies-411-23 the search, the role and the unit find invitations', async () => {
    const { asOwnerToken, tree, norte, finanzas } = await world()

    expect(emails(await list(asOwnerToken, { q: norte.email.toUpperCase() }))).toEqual([
      norte.email,
    ])
    const byUnit = await list(asOwnerToken, { 'f.unit': tree.sedeNorte.id })
    expect(invitedIn(byUnit).map((item) => item.email)).toEqual([norte.email])
    const byRole = await list(asOwnerToken, { 'f.role': 'admin' })
    expect(invitedIn(byRole).map((item) => item.email)).toEqual([finanzas.email])
  })

  it('@id:companies-411-23 sorting by name puts each invitation where its email falls', async () => {
    const { asOwnerToken, company } = await world()
    const email = emailFor('beb')
    await inviteOne(asOwnerToken, { email, roleKey: 'viewer', unitId: company.id })

    const page = await list(asOwnerToken, { sort: 'name' })
    const labels = page.items.map((item) => item.name ?? item.email)

    expect(labels.indexOf(email)).toBeGreaterThan(labels.indexOf('Bea'))
    expect(labels.indexOf(email)).toBeLessThan(labels.indexOf('Luis'))
  })

  it('@id:companies-411-23 sorting by state keeps each state together, and turns round', async () => {
    const { asOwnerToken, company, luis } = await world()
    await setMember(company, { memberId: luis.memberId, status: 'suspended' })
    const groups = async (sort: string) => {
      const page = await list(asOwnerToken, { sort })
      expect(page.total).toBe(8)

      return page.items
        .map((item) => item.status)
        .reduce<string[]>((kept, status) => {
          if (kept.at(-1) !== status) kept.push(status)
          return kept
        }, [])
    }

    const up = await groups('state')

    expect([...up].sort()).toEqual(['active', 'invited', 'suspended'])
    expect(await groups('-state')).toEqual(up.toReversed())
  })

  it('@id:companies-411-23 the pages run across members and invitations, repeating nobody', async () => {
    const { asOwnerToken } = await world()

    const pages = await Promise.all(
      ['1', '2', '3', '4'].map((page) => list(asOwnerToken, { page, pageSize: '3' })),
    )

    expect(pages.map(({ total }) => total)).toEqual([8, 8, 8, 8])
    expect(pages.map(({ items }) => items.length)).toEqual([3, 3, 2, 0])
    expect(new Set(pages.flatMap(({ items }) => items.map(({ id }) => id))).size).toBe(8)
  })

  it('@id:companies-411-24 an administrator of a branch gets only its invitations and their accesses there', async () => {
    const { asBeaToken, company, tree, norte, finanzas } = await world()
    await addAccess(company, { id: finanzas.id, roleKey: 'viewer', unitId: tree.oficinaNorte.id })

    const page = await list(asBeaToken)

    expect(
      invitedIn(page)
        .map((item) => item.email)
        .sort(),
    ).toEqual([norte.email, finanzas.email].sort())
    expect(page.items.find((item) => item.id === finanzas.id)).toMatchObject({
      access: { roleKey: 'viewer', unit: { id: tree.oficinaNorte.id } },
      accesses: 1,
      invitation: { invitedBy: null },
    })
    expect(page.counts.state).toMatchObject({ invited: 2 })
    expect(invitedIn(await list(asBeaToken, { 'f.role': 'admin' }))).toEqual([])
    expect(await list(asBeaToken, { 'f.unit': tree.finanzas.id })).toMatchObject({ total: 0 })
    expect(await list(asBeaToken, { q: 'saul' })).toMatchObject({ total: 0 })
  })

  it('@id:companies-411-22 the invitations of another company never come', async () => {
    const mine = await world()
    const other = await world()
    const theirs: Invitation[] = [other.norte, other.sur, other.finanzas]

    const page = await list(mine.asOwnerToken)

    expect(invitedIn(page)).toHaveLength(3)
    for (const { email } of theirs) expect(emails(page)).not.toContain(email)
  })
})
