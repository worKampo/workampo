import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'
import { newSession, ORIGIN } from '../../creation/create-company/create-company.test-support'
import { addMember } from '../../units/units.test-support'
import { allAccesses, membershipOf } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { accessEntries, accessesApi, rolesOf } from './access-change.test-support'

// Ticket #413: giving, changing and removing an access through the API, with who may and what each refusal answers.
// Its rules, one by one, are in the domain and in the logic of each (#74, #593).

const FORBIDDEN = { status: 403, code: 'companies.forbidden' }
const NOT_FOUND = { status: 404, code: 'companies.not_found' }
const NOT_HELD = { status: 403, code: 'companies.role_not_held' }

async function example() {
  const base = await northwindWithPeople()
  const { company, owner, rosa, bea } = base

  return {
    ...base,
    owner: accessesApi(owner.token, company),
    ownerId: owner.userId,
    asRosa: accessesApi(rosa.token, company),
    asBea: accessesApi(bea.token, company),
  }
}

describe('the accesses of a person, through the API', () => {
  it('@id:companies-413-1 gives another access, and the person has both', async () => {
    const { company, tree, luis, owner } = await example()

    const response = await owner.give(luis.userId, {
      unitId: tree.almacenSur.id,
      roleKey: 'admin',
    })

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      unitId: tree.almacenSur.id,
      roleKey: 'admin',
      changes: [{ id: expect.any(String), action: 'core.members.access_given' }],
    })
    expect(await rolesOf(company, luis)).toEqual({
      [tree.finanzas.id]: 'viewer',
      [tree.almacenSur.id]: 'admin',
    })
  })

  it('@id:companies-413-2 giving the access they have writes nothing', async () => {
    const { company, tree, luis, owner } = await example()

    const response = await owner.give(luis.userId, { unitId: tree.finanzas.id, roleKey: 'viewer' })

    expect(await response.json()).toMatchObject({ changes: [] })
    expect(await rolesOf(company, luis)).toEqual({ [tree.finanzas.id]: 'viewer' })
    expect(await accessEntries(company)).toEqual([])
  })

  it('@id:companies-413-13 giving another role where they have one changes it', async () => {
    const { company, tree, luis, owner } = await example()

    const response = await owner.give(luis.userId, { unitId: tree.finanzas.id, roleKey: 'admin' })

    expect(await response.json()).toMatchObject({
      changes: [{ action: 'core.members.access_changed' }],
    })
    expect(await rolesOf(company, luis)).toEqual({ [tree.finanzas.id]: 'admin' })
  })

  it('@id:companies-413-9 changes the role of an access', async () => {
    const { company, tree, marta, owner } = await example()
    const unitId = tree.sedeSur.id

    const response = await owner.change(marta.userId, { unitId, roleKey: 'viewer' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      unitId,
      roleKey: 'viewer',
      changes: [{ id: expect.any(String), action: 'core.members.access_changed' }],
    })
    expect((await rolesOf(company, marta))[unitId]).toBe('viewer')
  })

  it('refuses a request without its key, without a unit or without a role', async () => {
    const { company, tree, luis, owner } = await example()
    const body = { unitId: tree.sedeSur.id, roleKey: 'viewer' }
    const before = await allAccesses(company)

    for (const response of [
      await owner.giveWithoutKey(luis.userId, body),
      await owner.give(luis.userId, { unitId: body.unitId }),
      await owner.give(luis.userId, { roleKey: body.roleKey }),
      await owner.change(luis.userId, { unitId: tree.finanzas.id }),
    ])
      await expectProblem(response, { status: 400, code: 'companies.invalid_request' })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('gives no access on a unit that is turned off', async () => {
    const { company, tree, luis, owner } = await example()
    await env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?')
      .bind(tree.sedeSur.id)
      .run()
    const before = await allAccesses(company)

    await expectProblem(
      await owner.give(luis.userId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
      NOT_FOUND,
    )
    expect(await allAccesses(company)).toEqual(before)
  })
})

describe('who may change the accesses of a person', () => {
  it('a member and a viewer always get the same 403, whoever they ask about', async () => {
    const { company, tree, luis, marta, ownerId } = await example()
    const before = await allAccesses(company)

    for (const person of [luis, marta]) {
      const api = accessesApi(person.token, company)
      for (const userId of [person.userId, ownerId, crypto.randomUUID()]) {
        const unitId = tree.finanzas.id
        await expectProblem(await api.give(userId, { unitId, roleKey: 'viewer' }), FORBIDDEN)
        await expectProblem(await api.change(userId, { unitId, roleKey: 'viewer' }), FORBIDDEN)
        await expectProblem(await api.remove(userId, unitId), FORBIDDEN)
      }
    }
    expect(await allAccesses(company)).toEqual(before)
  })

  it('someone of no company, or of another one, finds nothing', async () => {
    const { company, tree, luis } = await example()
    const other = await example()
    const outsider = accessesApi((await newSession()).token, company)
    const give = { unitId: tree.sedeSur.id, roleKey: 'viewer' }

    await expectProblem(await outsider.give(luis.userId, give), NOT_FOUND)
    await expectProblem(await other.owner.give(luis.userId, give), NOT_FOUND)
    await expectProblem(await other.owner.give(other.luis.userId, give), NOT_FOUND)
  })

  it('@id:companies-413-5 an admin of only Sede Norte gives inside it, 404 outside, and 403 a role they do not hold', async () => {
    const { company, tree, marta, asBea } = await example()
    const { userId } = marta

    expect(
      (await asBea.give(userId, { unitId: tree.oficinaNorte.id, roleKey: 'admin' })).status,
    ).toBe(201)
    const before = await allAccesses(company)
    for (const unitId of [tree.sedeSur.id, company.id])
      await expectProblem(await asBea.give(userId, { unitId, roleKey: 'viewer' }), NOT_FOUND)
    for (const [roleKey, refusal] of [
      ['auditor', NOT_HELD],
      ['owner', { status: 403, code: 'companies.access_owner' }],
    ] as const)
      await expectProblem(await asBea.give(userId, { unitId: tree.sedeNorte.id, roleKey }), refusal)
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-413-12 the access outside the branch is not found, and the only one they see can go', async () => {
    const { company, tree, marta, asBea } = await example()
    const { userId } = marta

    await expectProblem(
      await asBea.change(userId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
      NOT_FOUND,
    )
    await expectProblem(await asBea.remove(userId, tree.sedeSur.id), NOT_FOUND)
    expect((await asBea.remove(userId, tree.almacenNorte.id)).status).toBe(200)
    expect(await rolesOf(company, marta)).toEqual({ [tree.sedeSur.id]: 'member' })
  })

  it('@id:companies-413-11 nobody changes their own', async () => {
    const { company, rosa, asRosa } = await example()
    const before = await allAccesses(company)
    const own = { status: 403, code: 'companies.access_own' }
    const access = { unitId: company.id, roleKey: 'viewer' }

    await expectProblem(await asRosa.give(rosa.userId, access), own)
    await expectProblem(await asRosa.change(rosa.userId, access), own)
    await expectProblem(await asRosa.remove(rosa.userId, company.id), own)
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-413-10 nobody changes those of the owner', async () => {
    const { company, tree, ownerId, asRosa } = await example()
    const before = await allAccesses(company)
    const owners = { status: 403, code: 'companies.access_owner' }

    await expectProblem(
      await asRosa.give(ownerId, { unitId: tree.sedeSur.id, roleKey: 'viewer' }),
      owners,
    )
    await expectProblem(
      await asRosa.change(ownerId, { unitId: company.id, roleKey: 'viewer' }),
      owners,
    )
    await expectProblem(await asRosa.remove(ownerId, company.id), owners)
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-413-4 the last access is not removed', async () => {
    const { company, tree, luis, owner } = await example()
    const before = await allAccesses(company)

    await expectProblem(await owner.remove(luis.userId, tree.finanzas.id), {
      status: 409,
      code: 'companies.last_access',
    })
    expect(await allAccesses(company)).toEqual(before)
  })

  it('@id:companies-413-14 an access removed no longer counts in their next request', async () => {
    const { company, tree, luis, owner } = await example()
    const ana = await addMember(company, {
      name: 'Ana',
      roles: [{ role: 'admin' }, { role: 'member', unitId: tree.finanzas.id }],
    })
    const asAna = accessesApi(ana.token, company)
    const give = { unitId: tree.sedeSur.id, roleKey: 'viewer' }
    expect((await asAna.give(luis.userId, give)).status).toBe(201)

    expect((await owner.remove(ana.userId, company.id)).status).toBe(200)

    await expectProblem(await asAna.give(luis.userId, { ...give, roleKey: 'member' }), FORBIDDEN)
    expect((await membershipOf(ana.memberId))?.main_role).toBeNull()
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

  it('over it a change is refused with nothing written, and one that changes nothing does not count', async () => {
    const { company, tree, luis, rosa } = await example()
    const app = createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] })
    const change = (roleKey: string) =>
      app.request(
        `${ORIGIN}/api/t/${company.slug}/people/${luis.userId}/accesses/${tree.finanzas.id}`,
        {
          method: 'PATCH',
          headers: {
            'CF-Connecting-IP': newIp(),
            Cookie: `__Host-session=${rosa.token}`,
            Origin: ORIGIN,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ roleKey }),
        },
        Object.assign({}, env, { RATE_LIMIT_CHANGES_PER_COMPANY: '1' }),
      )

    expect((await change('viewer')).status).toBe(200)
    expect((await change('member')).status).toBe(200)
    await expectProblem(await change('admin'), { status: 429, code: 'api.too_many_changes' })

    expect(await rolesOf(company, luis)).toEqual({ [tree.finanzas.id]: 'member' })
    expect(await accessEntries(company)).toHaveLength(1)
  })
})
