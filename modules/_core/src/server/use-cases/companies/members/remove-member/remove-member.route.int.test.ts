import { env, exports } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'
import { newSession, ORIGIN } from '../../creation/create-company/create-company.test-support'
import { actionsOf, entriesOf, onlyEntry, unitNames } from '../../history/history.test-support'
import {
  emailFor,
  invitationsApi,
  inviteOne,
  itemFor,
  memberEmail,
} from '../../invitations/_shared/invitations-api.test-support'
import { addMember, type Company, unitsApi } from '../../units/units.test-support'
import {
  accessesOf,
  allAccesses,
  membershipOf,
  shardMemberOf,
  shardMemberWriteFails,
} from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'

// Ticket #414: removing a person from the company through the API. Its rules, one by one, are in the domain and in
// remove-member.int.test.ts (#74, #594).

const NOT_FOUND = { status: 404, code: 'companies.not_found' }

type Asked = { token: string; company: Company; personId: string }

const requestOf = ({ token, company, personId }: Asked) =>
  new Request(`${ORIGIN}/api/t/${company.slug}/people/${personId}/remove`, {
    method: 'POST',
    headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${token}`, Origin: ORIGIN },
  })

const remove = (asked: Asked) => exports.default.fetch(requestOf(asked))

// The same with bindings of the test's own: a database that fails, or another limit.
const removeWith = async (bindings: object, asked: Asked) =>
  createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] }).request(
    requestOf(asked),
    undefined,
    Object.assign({}, env, bindings),
  )

const kept = async (company: Company) => ({
  accesses: await allAccesses(company),
  actions: actionsOf(await entriesOf(company.id)),
})

// Someone with an account of their own, put in the company with no access.
async function join(company: Company, { userId }: { userId: string }) {
  const at = new Date().toISOString()
  const memberId = crypto.randomUUID()
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', NULL, ?, ?, ?)",
  )
    .bind(memberId, company.id, userId, at, at, userId)
    .run()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_members (id, tenant_id, user_id, status, name, email, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', 'Ana', ?, ?, ?, ?, ?)",
  )
    .bind(memberId, company.id, userId, emailFor('ana'), at, at, at, userId)
    .run()
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('removing a person from the company', () => {
  it('@id:companies-414-1 they are out at once and nothing of them is left', async () => {
    const { company, owner, marta } = await northwindWithPeople()

    const response = await remove({ token: owner.token, company, personId: marta.userId })

    expect(response.status).toBe(204)
    expect(await membershipOf(marta.memberId)).toBeNull()
    expect(await shardMemberOf(company, marta.memberId)).toBeNull()
    expect(await accessesOf(company, marta.memberId)).toEqual([])
  })

  it('@id:companies-414-9 their next request there is a 404, and the same session goes on in their other company', async () => {
    const { company, owner } = await northwindWithPeople()
    const other = await northwindWithPeople()
    const ana = other.owner
    await join(company, ana)
    expect((await unitsApi(ana.token, company.slug).list()).status).not.toBe(404)

    await remove({ token: owner.token, company, personId: ana.userId })

    await expectProblem(await unitsApi(ana.token, company.slug).list(), NOT_FOUND)
    expect((await unitsApi(ana.token, other.company.slug).list()).status).toBe(200)
  })

  it('@id:companies-414-3 nobody removes the owner, and nothing changes', async () => {
    const { company, owner, rosa } = await northwindWithPeople()
    const before = await kept(company)

    await expectProblem(await remove({ token: rosa.token, company, personId: owner.userId }), {
      status: 403,
      code: 'companies.access_owner',
    })
    expect(await kept(company)).toEqual(before)
  })

  it('@id:companies-414-5 nobody removes themselves, and nothing changes', async () => {
    const { company, rosa } = await northwindWithPeople()
    const before = await kept(company)

    await expectProblem(await remove({ token: rosa.token, company, personId: rosa.userId }), {
      status: 403,
      code: 'companies.access_own',
    })
    expect(await kept(company)).toEqual(before)
  })

  it('@id:companies-414-4 an admin of Sede Norte gets, for someone with an access outside, the 404 of who does not exist', async () => {
    const { company, bea, marta } = await northwindWithPeople()
    const before = await kept(company)
    const ask = async (personId: string) => {
      const response = await remove({ token: bea.token, company, personId })
      const text = await response.clone().text()
      await expectProblem(response, NOT_FOUND)

      return text
    }

    expect(await ask(marta.userId)).toBe(await ask(crypto.randomUUID()))
    expect(await kept(company)).toEqual(before)
  })

  it('who manages nobody gets the 403 for anyone, and who is not in the company the 404', async () => {
    const { company, luis, marta } = await northwindWithPeople()
    const outsider = await newSession()

    for (const personId of [marta.userId, crypto.randomUUID()])
      await expectProblem(await remove({ token: luis.token, company, personId }), {
        status: 403,
        code: 'companies.forbidden',
      })
    await expectProblem(
      await remove({ token: outsider.token, company, personId: marta.userId }),
      NOT_FOUND,
    )
  })

  it('@id:companies-414-6 it leaves one entry in the history, with each access lost', async () => {
    const { company, tree, rosa, marta } = await northwindWithPeople()

    await remove({ token: rosa.token, company, personId: marta.userId })

    const entry = onlyEntry(await entriesOf(company.id), 'core.members.removed')
    expect(entry).toMatchObject({
      actor_id: rosa.userId,
      target_type: 'member',
      target_id: marta.userId,
    })
    expect(entry.changes).toHaveLength(5)
    expect(entry.changes).toEqual(
      expect.arrayContaining([
        { field: 'membership', type: 'status', before: 'active', after: null },
        { field: 'role', type: 'role', before: 'member', after: null },
        { field: 'unit', type: 'unit', before: tree.almacenNorte.id, after: null },
        { field: 'unit', type: 'unit', before: tree.sedeSur.id, after: null },
      ]),
    )
    const lost = { userId: marta.userId, effect: 'loses', roleKey: 'member' }
    expect(entry.consequences).toEqual([lost, lost])
    expect(unitNames(entry)).toEqual({
      direct: ['Almacén Norte', 'Sede Sur'],
      above: [company.name, 'Sede Norte'],
    })
  })

  it('@id:companies-414-8 removed, they are invited again with the same email', async () => {
    const { company, tree, owner, marta } = await northwindWithPeople()
    const caller = { token: owner.token, company }
    const item = { ...itemFor(tree.sedeNorte.id), email: await memberEmail(company, marta) }
    expect((await invitationsApi(caller).create([item])).ok).toBe(false)

    await remove({ ...caller, personId: marta.userId })

    expect((await inviteOne(caller, item)).email).toBe(item.email)
  })

  it('@id:companies-414-10 the invitations they sent stay as they were', async () => {
    const { company, tree, owner, bea } = await northwindWithPeople()
    const sent = await inviteOne({ token: bea.token, company }, itemFor(tree.almacenNorte.id))

    await remove({ token: owner.token, company, personId: bea.userId })

    const response = await invitationsApi({ token: owner.token, company }).read(sent.id)
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ link: sent.link, invitedBy: null })
  })

  it('someone with no access at all is removed by who sees the whole company, not by an admin of a branch', async () => {
    const { company, bea, rosa } = await northwindWithPeople()
    const pau = await addMember(company, { name: 'Pau', roles: [] })
    const asked = { company, personId: pau.userId }

    await expectProblem(await remove({ token: bea.token, ...asked }), NOT_FOUND)
    expect((await remove({ token: rosa.token, ...asked })).status).toBe(204)

    expect(onlyEntry(await entriesOf(company.id), 'core.members.removed').units).toEqual([])
  })
})

describe('a cleanup that fails', () => {
  async function removing() {
    const northwind = await northwindWithPeople()
    const { company, owner, marta } = northwind

    return { ...northwind, asked: { token: owner.token, company, personId: marta.userId } }
  }

  it('once is tried again in the same request', async () => {
    const { marta, asked } = await removing()

    const response = await removeWith(shardMemberWriteFails('delete', 1), asked)

    expect(response.status).toBe(204)
    expect(await membershipOf(marta.memberId)).toBeNull()
  })

  it('every time leaves them out all the same, and the log does not say who', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { company, marta, asked } = await removing()

    const response = await removeWith(shardMemberWriteFails('delete'), asked)

    expect(response.status).toBe(204)
    expect(await membershipOf(marta.memberId)).toMatchObject({ status: 'leaving' })
    await expectProblem(await unitsApi(marta.token, company.slug).list(), NOT_FOUND)
    expect(log.mock.calls).toEqual([
      [JSON.stringify({ event: 'members.removal_unfinished', error: 'Error' })],
    ])
  })

  it('is finished by asking again, and the history says it once', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { company, marta, asked } = await removing()
    await removeWith(shardMemberWriteFails('delete'), asked)

    expect((await remove(asked)).status).toBe(204)

    expect(await membershipOf(marta.memberId)).toBeNull()
    onlyEntry(await entriesOf(company.id), 'core.members.removed')
  })
})

describe('the limit of removals of a company', () => {
  it('refuses one too many, and a refused one does not count', async () => {
    const { company, owner, rosa, marta, luis } = await northwindWithPeople()
    const ask = (personId: string) =>
      removeWith({ RATE_LIMIT_CHANGES_PER_COMPANY: '1' }, { token: rosa.token, company, personId })

    expect((await ask(owner.userId)).status).toBe(403)
    expect((await ask(marta.userId)).status).toBe(204)
    await expectProblem(await ask(luis.userId), { status: 429, code: 'api.too_many_changes' })

    expect(await membershipOf(luis.memberId)).toMatchObject({ status: 'active' })
  })

  it('asking again to finish a removal does not count, even with none left', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { company, rosa, marta } = await northwindWithPeople()
    const asked = { token: rosa.token, company, personId: marta.userId }
    const limit = { RATE_LIMIT_CHANGES_PER_COMPANY: '1' }
    await removeWith({ ...shardMemberWriteFails('delete'), ...limit }, asked)
    expect(await membershipOf(marta.memberId)).toMatchObject({ status: 'leaving' })

    expect((await removeWith(limit, asked)).status).toBe(204)

    expect(await membershipOf(marta.memberId)).toBeNull()
  })
})
