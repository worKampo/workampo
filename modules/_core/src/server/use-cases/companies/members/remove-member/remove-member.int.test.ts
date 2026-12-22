import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import {
  type MembershipStatus,
  rejoinCheck,
} from '#domain/companies/permissions/membership/membership'
import { addMember, type Company, unitsApi } from '../../units/units.test-support'
import {
  accessesOf,
  allAccesses,
  insertAccess,
  membershipOf,
  recording,
  shardMemberOf,
} from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { finishRemoval, removeMember } from './remove-member.logic'

// Ticket #74: removing a member, for #414 to call. removeMember sets the membership «leaving» in DB_GLOBAL
// first, which cuts every access at once, then the shard member «leaving». finishRemoval, the shard's cleanup,
// deletes the member's accesses created before that instant, then the shard member and the membership: the
// person is «removed» (decision 4) and a new invitation with the same email fits. A retry repeats only what is
// missing and touches nothing else.

const NOT_FOUND = { status: 404, code: 'companies.not_found' }

// Whether the person may be invited into the company again, from the membership they have there, if any: what
// the invitation (#411, #414) asks.
async function rejoinOf(company: { id: string }, person: { userId: string }) {
  const row = await env.DB_GLOBAL.prepare(
    'SELECT status FROM core_memberships WHERE tenant_id = ? AND user_id = ?',
  )
    .bind(company.id, person.userId)
    .first<{ status: MembershipStatus }>()

  return rejoinCheck(row?.status)
}

// Both databases as they are: every membership of the company and every access in its shard.
async function snapshot(company: Company) {
  const memberships = await env.DB_GLOBAL.prepare(
    'SELECT id, status, main_role, updated_at FROM core_memberships WHERE tenant_id = ? ORDER BY id',
  )
    .bind(company.id)
    .all()
  const members = await env.DB_SHARD_1.prepare(
    'SELECT id, status, updated_at FROM core_members WHERE tenant_id = ? ORDER BY id',
  )
    .bind(company.id)
    .all()

  return {
    memberships: memberships.results,
    members: members.results,
    accesses: await allAccesses(company),
  }
}

async function northwindWithAna() {
  const northwind = await northwindWithPeople()
  const { company, tree } = northwind
  // «Ana» of the examples: admin of Sede Norte, member in Almacén Sur, viewer of the whole company.
  const ana = await addMember(company, {
    name: 'Ana Quitada',
    roles: [
      { role: 'admin', unitId: tree.sedeNorte.id },
      { role: 'member', unitId: tree.almacenSur.id },
      { role: 'viewer' },
    ],
  })

  return { ...northwind, ana }
}

// `env` whose shard refuses to write the member, as a failure between the two databases would.
const shardMemberWriteFails = () => ({
  ...env,
  DB_SHARD_1: new Proxy(env.DB_SHARD_1, {
    get(target, prop) {
      if (prop === 'prepare')
        return (query: string) => {
          if (/^update\s+"core_members"/i.test(query)) throw new Error('shard unavailable')
          return target.prepare(query)
        }
      const value = Reflect.get(target, prop, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  }),
})

const target = (company: { id: string }, memberId: string) => ({
  tenantId: company.id,
  shardId: 'shard-1',
  memberId,
})

describe('removeMember and finishRemoval', () => {
  it('@id:companies-74-18 removing Ana sets her leaving first, in both databases, and her next request is a 404', async () => {
    const { company, tree, ana, asOwner } = await northwindWithAna()
    const anaApi = unitsApi(ana.token, company.slug)
    expect((await anaApi.list()).status).toBe(200)

    await removeMember(env, { company: asOwner, memberId: ana.memberId })

    expect(await membershipOf(ana.memberId)).toMatchObject({ status: 'leaving' })
    expect(await shardMemberOf(company, ana.memberId)).toMatchObject({ status: 'leaving' })
    await expectProblem(await anaApi.list(), NOT_FOUND)
    await expectProblem(await anaApi.access(tree.almacenNorte.id), NOT_FOUND)
  })

  it('@id:companies-74-18 the cleanup takes her accesses, then her shard member and her membership: removed', async () => {
    const { company, ana, bea, asOwner } = await northwindWithAna()
    const others = (await allAccesses(company)).filter((row) => row.member_id !== ana.memberId)
    await removeMember(env, { company: asOwner, memberId: ana.memberId })

    await finishRemoval(env, target(company, ana.memberId))

    expect(await accessesOf(company, ana.memberId)).toEqual([])
    expect(await shardMemberOf(company, ana.memberId)).toBeNull()
    expect(await membershipOf(ana.memberId)).toBeNull()
    expect((await allAccesses(company)).filter((row) => row.member_id !== ana.memberId)).toEqual(
      others,
    )
    expect(await membershipOf(bea.memberId)).toMatchObject({ status: 'active' })
    await expectProblem(await unitsApi(ana.token, company.slug).list(), NOT_FOUND)
  })

  it('@id:companies-74-18 a cleanup that stopped half way is retried, finishes, and Ana never gets back in', async () => {
    const { company, tree, ana, asOwner } = await northwindWithAna()
    const others = (await allAccesses(company)).filter((row) => row.member_id !== ana.memberId)
    await removeMember(env, { company: asOwner, memberId: ana.memberId })
    // Half of the cleanup done: one of her accesses gone, the rest still there.
    await env.DB_SHARD_1.prepare('DELETE FROM core_assignments WHERE member_id = ? AND unit_id = ?')
      .bind(ana.memberId, tree.sedeNorte.id)
      .run()
    await expectProblem(await unitsApi(ana.token, company.slug).list(), NOT_FOUND)

    await finishRemoval(env, target(company, ana.memberId))
    await finishRemoval(env, target(company, ana.memberId))

    expect(await accessesOf(company, ana.memberId)).toEqual([])
    expect(await membershipOf(ana.memberId)).toBeNull()
    expect((await allAccesses(company)).filter((row) => row.member_id !== ana.memberId)).toEqual(
      others,
    )
    await expectProblem(await unitsApi(ana.token, company.slug).list(), NOT_FOUND)
  })

  it('@id:companies-74-18 removing a member twice leaves them leaving, and nothing else moves', async () => {
    const { company, ana, asOwner } = await northwindWithAna()
    await removeMember(env, { company: asOwner, memberId: ana.memberId })
    const after = await allAccesses(company)

    await removeMember(env, { company: asOwner, memberId: ana.memberId })

    expect(await membershipOf(ana.memberId)).toMatchObject({ status: 'leaving' })
    expect(await allAccesses(company)).toEqual(after)
  })

  it('@id:companies-74-20 a cleanup retried after new accesses were created only deletes those created before', async () => {
    const { company, tree, ana, asOwner } = await northwindWithAna()
    await removeMember(env, { company: asOwner, memberId: ana.memberId })
    // An access written after she was removed, an hour later than any clock skew between the two writes.
    const later = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    await insertAccess(company, {
      memberId: ana.memberId,
      roleKey: 'member',
      unitId: tree.finanzas.id,
      createdAt: later,
    })

    await finishRemoval(env, target(company, ana.memberId))

    expect(await accessesOf(company, ana.memberId)).toEqual([
      { unit_id: tree.finanzas.id, role_key: 'member', created_at: later },
    ])
  })

  it('@id:companies-74-19 she stays leaving until the cleanup ends, so she cannot be invited; removed, she can', async () => {
    const { company, ana, asOwner } = await northwindWithAna()

    await removeMember(env, { company: asOwner, memberId: ana.memberId })
    expect(await rejoinOf(company, ana)).toEqual({ ok: false, code: 'companies.member_leaving' })

    await finishRemoval(env, target(company, ana.memberId))
    expect(await rejoinOf(company, ana)).toEqual({ ok: true })
  })

  it('an admin of Sede Norte removes someone whose accesses are all inside Sede Norte', async () => {
    const { company, tree, asBea } = await northwindWithAna()
    const nora = await addMember(company, {
      name: 'Nora',
      roles: [
        { role: 'member', unitId: tree.almacenNorte.id },
        { role: 'viewer', unitId: tree.oficinaNorte.id },
      ],
    })

    await removeMember(env, { company: asBea, memberId: nora.memberId })

    expect(await membershipOf(nora.memberId)).toMatchObject({ status: 'leaving' })
    expect(await shardMemberOf(company, nora.memberId)).toMatchObject({ status: 'leaving' })
  })

  it('nobody removes themselves, and nothing is written in either database', async () => {
    const { company, rosa, asRosa } = await northwindWithAna()
    const before = await snapshot(company)

    await expect(
      removeMember(env, { company: asRosa, memberId: rosa.memberId }),
    ).rejects.toMatchObject({ code: 'companies.access_own' })
    expect(await snapshot(company)).toEqual(before)
  })

  it('the owner is never removed, and nothing is written in either database', async () => {
    const { company, owner, asRosa } = await northwindWithAna()
    const before = await snapshot(company)

    await expect(
      removeMember(env, { company: asRosa, memberId: owner.memberId }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })
    expect(await snapshot(company)).toEqual(before)
  })

  it('an admin of Sede Norte cannot remove someone with an access in Sede Sur: not found, nothing written', async () => {
    const { company, marta, ana, asBea } = await northwindWithAna()
    const before = await snapshot(company)

    // Marta: member in Almacén Norte and in Sede Sur. Ana: admin of Sede Norte, member in Almacén Sur, viewer of
    // the whole company.
    for (const memberId of [marta.memberId, ana.memberId])
      await expect(removeMember(env, { company: asBea, memberId })).rejects.toMatchObject({
        code: 'companies.not_found',
      })
    expect(await snapshot(company)).toEqual(before)
  })

  it('a member that does not exist, or belongs to another company, is not found', async () => {
    const { company, asOwner } = await northwindWithAna()
    const other = await northwindWithAna()
    const before = await snapshot(company)
    const othersBefore = await snapshot(other.company)

    for (const memberId of [crypto.randomUUID(), other.ana.memberId])
      await expect(removeMember(env, { company: asOwner, memberId })).rejects.toMatchObject({
        code: 'companies.not_found',
      })
    expect(await snapshot(company)).toEqual(before)
    expect(await snapshot(other.company)).toEqual(othersBefore)
  })

  it('a cleanup for someone never removed does nothing: a stray cleanup never removes an active member', async () => {
    const { company, luis } = await northwindWithAna()
    const before = await snapshot(company)

    await finishRemoval(env, target(company, luis.memberId))

    expect(await snapshot(company)).toEqual(before)
    expect(await membershipOf(luis.memberId)).toMatchObject({ status: 'active' })
  })

  it('@id:companies-74-18 removeMember reads the shard, writes DB_GLOBAL first, then the shard: three calls', async () => {
    const { company, ana, asOwner } = await northwindWithAna()
    const recorded = recording()

    await removeMember(recorded.env, { company: asOwner, memberId: ana.memberId })

    expect(recorded.calls).toEqual(['shard', 'global', 'shard'])
    expect(await shardMemberOf(company, ana.memberId)).toMatchObject({ status: 'leaving' })
  })

  it('@id:companies-74-18 finishRemoval reads DB_GLOBAL, cleans the shard in one batch, then deletes the membership: three calls', async () => {
    const { company, ana, asOwner } = await northwindWithAna()
    await removeMember(env, { company: asOwner, memberId: ana.memberId })
    const recorded = recording()

    await finishRemoval(recorded.env, target(company, ana.memberId))

    expect(recorded.calls).toEqual(['global', 'shard', 'global'])
    expect(await membershipOf(ana.memberId)).toBeNull()
  })

  it('@id:companies-74-18 when the shard write fails, she is already leaving and out; the cleanup still finishes', async () => {
    const { company, ana, asOwner } = await northwindWithAna()

    await expect(
      removeMember(shardMemberWriteFails(), { company: asOwner, memberId: ana.memberId }),
    ).rejects.toThrow('shard unavailable')

    expect(await membershipOf(ana.memberId)).toMatchObject({ status: 'leaving' })
    expect(await shardMemberOf(company, ana.memberId)).toMatchObject({ status: 'active' })
    await expectProblem(await unitsApi(ana.token, company.slug).list(), NOT_FOUND)

    await finishRemoval(env, target(company, ana.memberId))

    expect(await accessesOf(company, ana.memberId)).toEqual([])
    expect(await shardMemberOf(company, ana.memberId)).toBeNull()
    expect(await membershipOf(ana.memberId)).toBeNull()
  })

  it('a cleanup keeps someone who became the owner meanwhile: the owner’s access, the member and the membership', async () => {
    const { company, ana, asOwner } = await northwindWithAna()
    await removeMember(env, { company: asOwner, memberId: ana.memberId })
    // The ownership passed to her after the rules read: her access on the whole company is now the owner's.
    await env.DB_SHARD_1.prepare(
      "UPDATE core_assignments SET role_key = 'owner' WHERE tenant_id = ? AND member_id = ? AND unit_id = ?",
    )
      .bind(company.id, ana.memberId, company.id)
      .run()

    await finishRemoval(env, target(company, ana.memberId))

    expect((await accessesOf(company, ana.memberId)).map((row) => row.role_key)).toEqual(['owner'])
    expect(await shardMemberOf(company, ana.memberId)).toMatchObject({ status: 'leaving' })
    expect(await membershipOf(ana.memberId)).toMatchObject({ status: 'leaving' })
  })

  it('@id:companies-74-18 an access given outside the remover’s branch after the rules read stops the removal: she stays', async () => {
    const { company, tree, asBea } = await northwindWithPeople()
    // Bea is admin of Sede Norte; Ana, only in Almacén Norte, is hers to remove, until Finanzas gives her an access.
    const ana = await addMember(company, {
      name: 'Ana Norte',
      roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
    })
    const recorded = recording(() =>
      insertAccess(company, {
        memberId: ana.memberId,
        roleKey: 'viewer',
        unitId: tree.finanzas.id,
        createdAt: new Date().toISOString(),
      }),
    )

    await expect(
      removeMember(recorded.env, { company: asBea, memberId: ana.memberId }),
    ).rejects.toMatchObject({ code: 'companies.not_found' })

    expect(await membershipOf(ana.memberId)).toMatchObject({ status: 'active' })
    expect(await shardMemberOf(company, ana.memberId)).toMatchObject({ status: 'active' })
    expect(await accessesOf(company, ana.memberId)).toHaveLength(2)
  })

  it('@id:companies-74-18 an access given inside the branch after the rules read is decided again, and the cleanup takes it', async () => {
    const { company, tree, asBea } = await northwindWithPeople()
    const ana = await addMember(company, {
      name: 'Ana Norte',
      roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
    })
    const recorded = recording(() =>
      insertAccess(company, {
        memberId: ana.memberId,
        roleKey: 'viewer',
        unitId: tree.oficinaNorte.id,
        createdAt: new Date().toISOString(),
      }),
    )

    await removeMember(recorded.env, { company: asBea, memberId: ana.memberId })
    await finishRemoval(env, target(company, ana.memberId))

    expect(await accessesOf(company, ana.memberId)).toEqual([])
    expect(await membershipOf(ana.memberId)).toBeNull()
  })

  it('@id:companies-74-18 removing her again after the shard write failed keeps the instant and author DB_GLOBAL has: four calls', async () => {
    const { ana, asOwner, asRosa } = await northwindWithAna()
    await expect(
      removeMember(shardMemberWriteFails(), { company: asOwner, memberId: ana.memberId }),
    ).rejects.toThrow()
    const started = await env.DB_GLOBAL.prepare(
      'SELECT updated_at, updated_by FROM core_memberships WHERE id = ?',
    )
      .bind(ana.memberId)
      .first()
    const recorded = recording()

    await removeMember(recorded.env, { company: asRosa, memberId: ana.memberId })

    expect(recorded.calls).toEqual(['shard', 'global', 'global', 'shard'])
    expect(
      await env.DB_SHARD_1.prepare(
        'SELECT status, updated_at, updated_by FROM core_members WHERE id = ?',
      )
        .bind(ana.memberId)
        .first(),
    ).toEqual({ status: 'leaving', ...started })
  })
})
