import { expect, test } from '@playwright/test'
import { expectProblem, isStaging, ownCompany, ownNorthwind } from '../units/units.test-support'
import {
  askEntry,
  askPerson,
  idsOf,
  insertSupportEntry,
  LOCAL_ONLY,
  leaveCompany,
  minutesAgo,
  person,
  readHistory,
} from './history.test-support'

// Ticket #596: the record of an entry and the summary of a person, as the API answers them.

const FORBIDDEN = { status: 403, code: 'companies.forbidden' }

test('@id:companies-596-4 the record of what support did brings support, without the person or the reason', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company } = await ownNorthwind()
  const actorId = crypto.randomUUID()
  const reason = 'Ticket de soporte 42'
  const id = await insertSupportEntry(company, { actorId, reason, at: minutesAgo(5) })

  const response = await askEntry(owner, { slug: company.slug, id })

  expect(response.status()).toBe(200)
  const body = await response.text()
  expect(body).toContain(id)
  expect(body).toContain('"type":"support"')
  for (const value of [actorId, reason]) expect(body).not.toContain(value)
})

test("@id:companies-596-5 an entry that does not exist and another company's answer the same 404, and a member gets 403 for both", async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company } = await ownNorthwind()
  const { slug } = company
  const other = await ownCompany('Contoso')
  const [own] = idsOf(await readHistory(owner, { slug }))
  const [ofAnother] = idsOf(await readHistory(other.owner, { slug: other.company.slug }))
  if (!own || !ofAnother) throw new Error('no entries')
  const member = await person(company, {
    name: 'Dani',
    roles: [{ role: 'member', unitId: company.id }],
  })
  expect((await askEntry(owner, { slug, id: own })).status()).toBe(200)

  const answers = []
  for (const id of [crypto.randomUUID(), ofAnother]) {
    const response = await askEntry(owner, { slug, id })
    expect(response.status()).toBe(404)
    const { code, title, detail } = (await response.json()) as Record<string, unknown>
    answers.push({ code, title, detail })
  }
  expect(answers[1]).toEqual(answers[0])

  for (const id of [own, crypto.randomUUID(), ofAnother])
    await expectProblem(await askEntry(member.api, { slug, id }), FORBIDDEN)
})

test('@id:companies-596-8 the summary of someone of another company, or who already left, is a 404 with neither name nor email, and a member gets 403 for anyone', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const other = await ownCompany('Contoso')
  const stranger = (await (await other.owner.get('/api/me')).json()) as {
    id: string
    email: string
  }
  const current = await person(company, {
    name: 'Aisha Bello',
    roles: [{ role: 'member', unitId: tree.sedeNorte }],
  })
  const gone = await person(company, {
    name: 'Pablo Ruiz',
    roles: [{ role: 'member', unitId: tree.sedeNorte }],
  })
  const member = await person(company, {
    name: 'Dani',
    roles: [{ role: 'member', unitId: company.id }],
  })
  await leaveCompany(gone)

  const found = await askPerson(owner, { slug, userId: current.userId })
  expect(found.status()).toBe(200)
  expect(await found.json()).toEqual({
    userId: current.userId,
    name: current.name,
    email: current.email,
    status: 'active',
    joinedAt: '2026-12-20T00:00:00.000Z',
    invitedBy: null,
    hasOneAccess: true,
    hasAccessOutside: false,
    pendingInvitations: 0,
    roles: [{ roleKey: 'member', unit: { id: tree.sedeNorte, name: 'Sede Norte', isRoot: false } }],
  })

  for (const { userId, hidden } of [
    { userId: stranger.id, hidden: ['Ana', stranger.email] },
    { userId: gone.userId, hidden: [gone.name, gone.email] },
  ]) {
    const response = await askPerson(owner, { slug, userId })
    expect(response.status()).toBe(404)
    const body = await response.text()
    // «Ana» as a whole value: the problem's own words may carry those letters.
    for (const value of hidden) expect(body).not.toContain(value === 'Ana' ? '"Ana"' : value)
  }

  for (const userId of [current.userId, gone.userId, stranger.id, crypto.randomUUID()])
    await expectProblem(await askPerson(member.api, { slug, userId }), FORBIDDEN)
})
