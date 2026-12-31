import { env, exports } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'
import { newSession, ORIGIN } from '../../creation/create-company/create-company.test-support'
import { actionsOf, entriesOf, onlyEntry, unitNames } from '../../history/history.test-support'
import {
  acceptLink,
  account,
  switchUnitOff,
} from '../../invitations/_shared/invitation-links.test-support'
import {
  invitationsApi,
  inviteOne,
  itemFor,
  memberEmail,
  tokenOf,
} from '../../invitations/_shared/invitations-api.test-support'
import {
  mainContactsOf,
  transfer,
} from '../../settings/transfer-ownership/transfer-ownership.test-support'
import { raceBefore } from '../../units/units.shard.test-support'
import { addMember, type Company, insertUnit, unitsApi } from '../../units/units.test-support'
import {
  allAccesses,
  as,
  insertAccess,
  membershipOf,
  shardMemberOf,
  shardMemberWriteFails,
} from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { leaveCompany } from './leave-company.logic'

// Ticket #768: leaving a company oneself. It is the removal of #414, whose steps are tested in remove-member.

const NOT_FOUND = { status: 404, code: 'companies.not_found' }

type Asked = { token?: string; company: Company }

const requestOf = ({ token, company }: Asked) =>
  new Request(`${ORIGIN}/api/t/${company.slug}/leave`, {
    method: 'POST',
    headers: {
      'CF-Connecting-IP': newIp(),
      Origin: ORIGIN,
      ...(token && { Cookie: `__Host-session=${token}` }),
    },
  })

const leave = (asked: Asked) => exports.default.fetch(requestOf(asked))

// The same with bindings of the test's own: a database that fails, or another limit.
const leaveWith = async (bindings: object, asked: Asked) =>
  createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] }).request(
    requestOf(asked),
    undefined,
    Object.assign({}, env, bindings),
  )

const kept = async (company: Company) => ({
  accesses: await allAccesses(company),
  actions: actionsOf(await entriesOf(company.id)),
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('leaving a company', () => {
  it('@id:access-768-1 they are out at once, and the same session goes on in their other company', async () => {
    const { company, tree, owner } = await northwindWithPeople()
    const other = await northwindWithPeople()
    const ana = other.owner
    const invitation = await inviteOne(
      { token: owner.token, company },
      { ...itemFor(tree.sedeNorte.id), email: await memberEmail(other.company, ana) },
    )
    expect((await acceptLink(tokenOf(invitation), ana.token)).status).toBe(200)
    expect((await unitsApi(ana.token, company.slug).list()).status).toBe(200)

    const response = await leave({ token: ana.token, company })

    expect(response.status).toBe(204)
    await expectProblem(await unitsApi(ana.token, company.slug).list(), NOT_FOUND)
    expect((await unitsApi(ana.token, other.company.slug).list()).status).toBe(200)
  })

  it('@id:access-768-2 the owner does not leave, and nothing changes', async () => {
    const { company, owner } = await northwindWithPeople()
    const before = await kept(company)

    await expectProblem(await leave({ token: owner.token, company }), {
      status: 403,
      code: 'companies.access_owner',
    })

    expect(await kept(company)).toEqual(before)
    expect(await membershipOf(owner.memberId)).toMatchObject({ status: 'active' })
  })

  it('once the ownership is passed, who had it leaves', async () => {
    const { company, owner, rosa } = await northwindWithPeople()
    await transfer({ token: owner.token, company }, { userId: rosa.userId })

    expect((await leave({ token: owner.token, company })).status).toBe(204)

    expect(await membershipOf(owner.memberId)).toBeNull()
  })

  it('who is not in the company, or has already left, gets the 404; with no session, the 401', async () => {
    const { company, luis } = await northwindWithPeople()
    const outsider = await newSession()
    await leave({ token: luis.token, company })

    for (const { token } of [outsider, luis])
      await expectProblem(await leave({ token, company }), NOT_FOUND)
    expect((await leave({ company })).status).toBe(401)
  })

  it('@id:access-768-4 the history says who left and each access lost', async () => {
    const { company, tree, marta } = await northwindWithPeople()

    await leave({ token: marta.token, company })

    const entries = await entriesOf(company.id)
    const entry = onlyEntry(entries, 'core.members.left')
    expect(entry).toMatchObject({ actor_id: marta.userId, target_id: marta.userId })
    expect(entry.changes).toEqual(
      expect.arrayContaining([
        { field: 'unit', type: 'unit', before: tree.almacenNorte.id, after: null },
        { field: 'unit', type: 'unit', before: tree.sedeSur.id, after: null },
      ]),
    )
    const lost = { userId: marta.userId, effect: 'loses', roleKey: 'member' }
    expect(entry.consequences).toEqual([lost, lost])
    expect(unitNames(entry).direct).toEqual(['Almacén Norte', 'Sede Sur'])
    expect(actionsOf(entries)).not.toContain('core.members.removed')
  })

  it('@id:access-768-5 invited again, they come back with only the accesses of the invitation', async () => {
    const { company, tree, owner, marta } = await northwindWithPeople()
    const email = await memberEmail(company, marta)
    const { session } = await account(email, 'Marta')
    await leave({ token: session, company })

    const invitation = await inviteOne(
      { token: owner.token, company },
      { ...itemFor(tree.finanzas.id, { roleKey: 'viewer' }), email },
    )
    expect((await acceptLink(tokenOf(invitation), session)).status).toBe(200)

    const row = await env.DB_SHARD_1.prepare(
      'SELECT a.role_key, a.unit_id FROM core_member_access a JOIN core_member m ON m.id = a.member_id WHERE m.tenant_id = ? AND m.user_id = ?',
    )
      .bind(company.id, marta.userId)
      .all()
    expect(row.results).toEqual([{ role_key: 'viewer', unit_id: tree.finanzas.id }])
  })

  it('@id:access-768-9 with their only unit off, or with no access at all, they leave too', async () => {
    const { company, tree } = await northwindWithPeople()
    const unit = await insertUnit(company, { name: 'Taller', kind: 'Área', parent: tree.root })
    const nora = await addMember(company, {
      name: 'Nora',
      roles: [{ role: 'member', unitId: unit.id }],
    })
    const pau = await addMember(company, { name: 'Pau', roles: [] })
    await switchUnitOff(unit.id)
    expect((await unitsApi(nora.token, company.slug).list()).status).toBe(403)

    for (const person of [nora, pau]) {
      expect((await leave({ token: person.token, company })).status).toBe(204)
      expect(await shardMemberOf(company, person.memberId)).toBeNull()
    }
  })

  it('the invitations they sent stay as they were', async () => {
    const { company, tree, owner, bea } = await northwindWithPeople()
    const sent = await inviteOne({ token: bea.token, company }, itemFor(tree.almacenNorte.id))

    await leave({ token: bea.token, company })

    const response = await invitationsApi({ token: owner.token, company }).read(sent.id)
    expect(await response.json()).toMatchObject({ link: sent.link })
  })

  it('nobody leaves being the main contact: it passes to the owner', async () => {
    const { company, owner, rosa } = await northwindWithPeople()
    // As a transfer that did not reach DB_GLOBAL leaves it: Rosa passed the ownership and is still the contact.
    await env.DB_GLOBAL.prepare('UPDATE core_company_contact SET user_id = ? WHERE tenant_id = ?')
      .bind(rosa.userId, company.id)
      .run()

    expect((await leave({ token: rosa.token, company })).status).toBe(204)

    expect(await mainContactsOf(company)).toEqual([owner.userId])
  })

  it('accesses that change under both attempts leave them in, and it does not say that they are out', async () => {
    const { company, tree, luis } = await northwindWithPeople()
    const units = [tree.almacenNorte.id, tree.sedeSur.id]
    const given = () =>
      insertAccess(company, {
        memberId: luis.memberId,
        roleKey: 'viewer',
        unitId: units.pop() ?? '',
        createdAt: new Date().toISOString(),
      })
    const raced = raceBefore({ write: /^update "core_member"/i, times: 2 }, given)

    await expect(leaveCompany(raced, await as(company, luis))).rejects.toMatchObject({
      status: 409,
      code: 'companies.leaving_interrupted',
    })

    expect(await membershipOf(luis.memberId)).toMatchObject({ status: 'active' })
    expect(await shardMemberOf(company, luis.memberId)).toMatchObject({ status: 'active' })
    expect((await leave({ token: luis.token, company })).status).toBe(204)
  })

  it('does not spend the removals of the company', async () => {
    const { company, luis, marta } = await northwindWithPeople()

    for (const { token } of [luis, marta]) {
      const response = await leaveWith({ RATE_LIMIT_CHANGES_PER_COMPANY: '1' }, { token, company })
      expect(response.status).toBe(204)
    }
  })

  it('a cleanup that fails leaves them out all the same', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { company, marta } = await northwindWithPeople()

    const response = await leaveWith(shardMemberWriteFails('delete'), {
      token: marta.token,
      company,
    })

    expect(response.status).toBe(204)
    expect(await membershipOf(marta.memberId)).toMatchObject({ status: 'leaving' })
    await expectProblem(await unitsApi(marta.token, company.slug).list(), NOT_FOUND)
  })
})
