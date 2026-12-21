import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember, unitsApi } from '../../units/units.test-support'
import { northwindWithPeople } from '../members.northwind.test-support'
import {
  accessesOf,
  allAccesses,
  insertAccess,
  loadRemoveMember,
  membershipOf,
  shardMemberOf,
} from '../members.test-support'

// Ticket #74: removing a member, for #414 to call. removeMember sets the membership «leaving» in DB_GLOBAL
// first, which cuts every access at once, then the shard member «leaving». finishRemoval, the shard's cleanup,
// deletes the member's accesses created before that instant, then the shard member and the membership: the
// person is «removed» (decision 4) and a new invitation with the same email fits. A retry repeats only what is
// missing and touches nothing else.

const NOT_FOUND = { status: 404, code: 'companies.not_found' }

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

const target = (company: { id: string }, memberId: string) => ({
  tenantId: company.id,
  shardId: 'shard-1',
  memberId,
})

describe('removeMember and finishRemoval', () => {
  it.fails('@id:companies-74-18 removing Ana sets her leaving first, in both databases, and her next request is a 404', async () => {
    const { company, tree, ana, asOwner } = await northwindWithAna()
    const anaApi = unitsApi(ana.token, company.slug)
    expect((await anaApi.list()).status).toBe(200)
    const { removeMember } = await loadRemoveMember()

    await removeMember(env, { company: asOwner, memberId: ana.memberId })

    expect(await membershipOf(ana.memberId)).toMatchObject({ status: 'leaving' })
    expect(await shardMemberOf(company, ana.memberId)).toMatchObject({ status: 'leaving' })
    await expectProblem(await anaApi.list(), NOT_FOUND)
    await expectProblem(await anaApi.access(tree.almacenNorte.id), NOT_FOUND)
  })

  it.fails('@id:companies-74-18 the cleanup takes her accesses, then her shard member and her membership: removed', async () => {
    const { company, ana, bea, asOwner } = await northwindWithAna()
    const others = (await allAccesses(company)).filter((row) => row.member_id !== ana.memberId)
    const { removeMember, finishRemoval } = await loadRemoveMember()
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

  it.fails('@id:companies-74-18 a cleanup that stopped half way is retried, finishes, and Ana never gets back in', async () => {
    const { company, tree, ana, asOwner } = await northwindWithAna()
    const others = (await allAccesses(company)).filter((row) => row.member_id !== ana.memberId)
    const { removeMember, finishRemoval } = await loadRemoveMember()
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

  it.fails('@id:companies-74-18 removing a member twice leaves them leaving, and nothing else moves', async () => {
    const { company, ana, asOwner } = await northwindWithAna()
    const { removeMember } = await loadRemoveMember()
    await removeMember(env, { company: asOwner, memberId: ana.memberId })
    const after = await allAccesses(company)

    await removeMember(env, { company: asOwner, memberId: ana.memberId })

    expect(await membershipOf(ana.memberId)).toMatchObject({ status: 'leaving' })
    expect(await allAccesses(company)).toEqual(after)
  })

  it.fails('@id:companies-74-20 a cleanup retried after new accesses were created only deletes those created before', async () => {
    const { company, tree, ana, asOwner } = await northwindWithAna()
    const { removeMember, finishRemoval } = await loadRemoveMember()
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
})
