import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import {
  newSession,
  newSlug,
  post,
  valid,
} from '../../creation/create-company/create-company.test-support'
import { entriesOf, onlyEntry, unitNames, whileFailing } from '../../history/history.test-support'
import { accessesOf, allAccesses, insertAccess } from '../../members/_shared/members.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { accessesApi, entryOf } from '../../members/access-change/access-change.test-support'
import { ampleLimit } from '../../units/units.shard.test-support'
import { passOwnership } from './transfer-ownership.logic'
import { ownersOf, TRANSFERRED, transfer } from './transfer-ownership.test-support'

// Ticket #360: the owner passes the company to an administrator of all of it.

const OLD = '2026-12-20T00:00:00.000Z'

const rolesOf = async (...args: Parameters<typeof accessesOf>) =>
  Object.fromEntries((await accessesOf(...args)).map((access) => [access.unit_id, access.role_key]))

describe('passing the ownership', () => {
  it('@id:companies-360-1 the two roles change, and it holds from the next request of both', async () => {
    const { company, owner, rosa } = await northwindWithPeople()

    const response = await transfer({ ...owner, company }, { userId: rosa.userId })

    expect(response.status).toBe(204)
    expect(await ownersOf(company)).toEqual([rosa.memberId])
    expect(await rolesOf(company, owner.memberId)).toEqual({ [company.id]: 'admin' })
    await expectProblem(await transfer({ ...owner, company }, { userId: rosa.userId }), {
      status: 403,
      code: 'companies.forbidden',
    })
    expect((await transfer({ ...rosa, company }, { userId: owner.userId })).status).toBe(204)
    expect(await ownersOf(company)).toEqual([owner.memberId])
  })

  it('@id:companies-360-1 the other accesses of both stay, and the two that change take a new date', async () => {
    const { company, tree, owner, rosa } = await northwindWithPeople()
    const elsewhere = { unitId: tree.finanzas.id, createdAt: OLD }
    await insertAccess(company, { ...elsewhere, memberId: rosa.memberId, roleKey: 'viewer' })
    await insertAccess(company, { ...elsewhere, memberId: owner.memberId, roleKey: 'member' })

    await transfer({ ...owner, company }, { userId: rosa.userId })

    const byUnit = async (memberId: string) =>
      new Map((await accessesOf(company, memberId)).map((access) => [access.unit_id, access]))
    const [passed, received] = [await byUnit(owner.memberId), await byUnit(rosa.memberId)]
    expect(passed.get(tree.finanzas.id)).toMatchObject({ role_key: 'member', created_at: OLD })
    expect(received.get(tree.finanzas.id)).toMatchObject({ role_key: 'viewer', created_at: OLD })
    expect(received.get(company.id)?.created_at).not.toBe(OLD)
    expect(passed.get(company.id)?.created_at).toBe(received.get(company.id)?.created_at)
  })

  it('@id:companies-360-6 the history keeps who did it, the owner before, the new one and when', async () => {
    const { company, owner, rosa } = await northwindWithPeople()

    await transfer({ ...owner, company }, { userId: rosa.userId })

    const entry = onlyEntry(await entriesOf(company.id), TRANSFERRED)
    expect(entry).toMatchObject({
      actor_id: owner.userId,
      target_type: 'member',
      target_id: rosa.userId,
      changes: [{ field: 'owner', type: 'person', before: owner.userId, after: rosa.userId }],
      consequences: [],
    })
    expect(unitNames(entry)).toEqual({ direct: [company.name], above: [] })
    expect((await accessesOf(company, rosa.memberId))[0]?.created_at).toBe(entry.created_at)
  })

  it('@id:companies-360-6 the owner before is kept as they were, also when someone else passes it', async () => {
    const { company, owner, rosa } = await northwindWithPeople()

    await passOwnership(env, {
      company: { tenantId: company.id, shardId: 'shard-1' },
      from: owner.userId,
      to: rosa.userId,
      by: { userId: 'support-1', requestId: 'request-1' },
      limit: ampleLimit,
    })

    expect(onlyEntry(await entriesOf(company.id), TRANSFERRED)).toMatchObject({
      actor_id: 'support-1',
      changes: [{ before: owner.userId, after: rosa.userId }],
    })
  })

  it('a role given before it is not undone after it', async () => {
    const { company, owner, bea } = await northwindWithPeople()
    const api = accessesApi(owner.token, company)
    const given = await entryOf(api.give(bea.userId, { unitId: company.id, roleKey: 'admin' }))
    await transfer({ ...owner, company }, { userId: bea.userId })
    await transfer({ ...bea, company }, { userId: owner.userId })

    await expectProblem(await api.undo(given), {
      status: 409,
      code: 'companies.change_superseded',
    })
    expect(await rolesOf(company, bea.memberId)).toMatchObject({ [company.id]: 'admin' })
  })
})

describe('what is refused, changing nothing', () => {
  // What a refusal leaves as it was: every access of the company and its history.
  const stateOf = async (company: Parameters<typeof allAccesses>[0]) => ({
    accesses: await allAccesses(company),
    entries: await entriesOf(company.id),
  })

  it('@id:companies-360-2 who is not an administrator of the whole company cannot receive it', async () => {
    const { company, owner, bea, luis, marta } = await northwindWithPeople()
    const outsider = await newSession()
    const other = await northwindWithPeople()
    const before = await stateOf(company)

    for (const { userId } of [bea, luis, marta, outsider, other.rosa, owner])
      await expectProblem(await transfer({ ...owner, company }, { userId }), {
        status: 409,
        code: 'companies.receiver_unavailable',
      })

    expect(await stateOf(company)).toEqual(before)
  })

  it('@id:companies-360-2 nor one who is suspended or leaving, in either database', async () => {
    const { company, owner, rosa } = await northwindWithPeople()
    const set = (db: typeof env.DB_GLOBAL, { table, status }: { table: string; status: string }) =>
      db.prepare(`UPDATE ${table} SET status = ? WHERE id = ?`).bind(status, rosa.memberId).run()
    const before = await stateOf(company)

    for (const [db, table] of [
      [env.DB_GLOBAL, 'core_user_membership'],
      [env.DB_SHARD_1, 'core_member'],
    ] as const)
      for (const status of ['suspended', 'leaving']) {
        await set(db, { table, status })
        await expectProblem(await transfer({ ...owner, company }, { userId: rosa.userId }), {
          status: 409,
          code: 'companies.receiver_unavailable',
        })
        await set(db, { table, status: 'active' })
      }

    expect(await stateOf(company)).toEqual(before)
  })

  it('@id:companies-827-6 nor one who owns as many companies as they may', async () => {
    const { company, owner, rosa } = await northwindWithPeople()
    const key = coreLimits['core.max-owned'].key
    await post(rosa.token, { body: { ...valid, slug: newSlug() } })
    await changeLimitTo(1, { key, userId: rosa.userId })
    const before = await stateOf(company)

    await expectProblem(await transfer({ ...owner, company }, { userId: rosa.userId }), {
      status: 409,
      code: 'companies.receiver_at_limit',
    })
    expect(await stateOf(company)).toEqual(before)

    await changeLimitTo(2, { key, userId: rosa.userId })
    expect((await transfer({ ...owner, company }, { userId: rosa.userId })).status).toBe(204)
  })

  it('@id:companies-360-4 an administrator, a member or a viewer gets 403', async () => {
    const { company, rosa, bea, luis, marta } = await northwindWithPeople()
    const before = await stateOf(company)

    for (const { token } of [rosa, bea, luis, marta])
      for (const { userId } of [rosa, marta])
        await expectProblem(await transfer({ token, company }, { userId }), {
          status: 403,
          code: 'companies.forbidden',
        })

    expect(await stateOf(company)).toEqual(before)
  })

  it('@id:companies-360-4 someone outside gets 404, and without a session 401', async () => {
    const { company, rosa } = await northwindWithPeople()
    const outsider = await newSession()

    await expectProblem(await transfer({ ...outsider, company }, { userId: rosa.userId }), {
      status: 404,
      code: 'companies.not_found',
    })
    expect((await transfer({ company }, { userId: rosa.userId })).status).toBe(401)
  })

  it('a body with nobody, or with something else, is refused', async () => {
    const { company, owner, rosa } = await northwindWithPeople()

    for (const body of [{}, { userId: '' }, { userId: rosa.userId, roleKey: 'owner' }])
      await expectProblem(await transfer({ ...owner, company }, body), {
        status: 400,
        code: 'companies.invalid_request',
      })
  })

  it('a write that fails halfway leaves both as they were, with no entry', async () => {
    const { company, owner, rosa } = await northwindWithPeople()
    const before = await stateOf(company)

    await whileFailing(
      {
        write: 'UPDATE ON core_member_access',
        when: `NEW.tenant_id = '${company.id}' AND NEW.role_key = 'owner'`,
      },
      async () => {
        const response = await transfer({ ...owner, company }, { userId: rosa.userId })
        expect(response.status).toBe(500)
      },
    )

    expect(await stateOf(company)).toEqual(before)
  })
})
