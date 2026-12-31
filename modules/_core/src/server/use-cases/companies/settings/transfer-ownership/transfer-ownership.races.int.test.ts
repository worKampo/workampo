import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { entriesOf, onlyEntry } from '../../history/history.test-support'
import {
  allAccesses,
  membershipOf,
  recording,
  shardMemberOf,
} from '../../members/_shared/members.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { accessesApi } from '../../members/access-change/access-change.test-support'
import { removePerson } from '../../members/remove-member/remove-member.logic'
import { raceBefore } from '../../units/units.shard.test-support'
import { addMember } from '../../units/units.test-support'
import { transferOwnership } from './transfer-ownership.logic'
import { ownersOf, TRANSFERRED, transfer } from './transfer-ownership.test-support'

// Ticket #360: what happens to the ownership when something else changes at the same time.

// The entry of the transfer is the first statement of its write.
const PASSING = /insert into "core_audit_event"/i

const twoAdmins = async () => {
  const people = await northwindWithPeople()
  const nora = await addMember(people.company, { name: 'Nora', roles: [{ role: 'admin' }] })

  return { ...people, nora }
}

describe('two transfers at once', () => {
  it('@id:companies-360-7 to different people: one holds, the other is refused and there is one owner', async () => {
    const { company, asOwner, owner, rosa, nora } = await twoAdmins()
    const raced = raceBefore(PASSING, () =>
      transfer({ ...owner, company }, { userId: nora.userId }),
    )

    await expect(
      transferOwnership(raced, { company: asOwner, to: rosa.userId }),
    ).rejects.toMatchObject({ code: 'companies.forbidden' })

    expect(await ownersOf(company)).toEqual([nora.memberId])
    onlyEntry(await entriesOf(company.id), TRANSFERRED)
  })

  it('@id:companies-360-7 sent together, only one answers yes', async () => {
    const { company, owner, rosa, nora } = await twoAdmins()

    const answers = await Promise.all(
      [rosa, nora].map(({ userId }) => transfer({ ...owner, company }, { userId })),
    )

    expect(answers.map(({ status }) => status).sort()).toEqual([204, 403])
    expect(await ownersOf(company)).toHaveLength(1)
  })
})

describe('the receiver changes meanwhile', () => {
  it('@id:companies-360-5 they stop being an administrator of the whole company: nothing changes', async () => {
    const { company, asOwner, owner, rosa } = await twoAdmins()
    const api = accessesApi(owner.token, company)
    const change = { unitId: company.id, roleKey: 'member' }
    const raced = raceBefore(PASSING, () => api.change(rosa.userId, change))

    await expect(
      transferOwnership(raced, { company: asOwner, to: rosa.userId }),
    ).rejects.toMatchObject({ code: 'companies.receiver_unavailable' })

    expect(await ownersOf(company)).toEqual([owner.memberId])
    const held = (await allAccesses(company)).find((one) => one.member_id === rosa.memberId)
    expect(held?.role_key).toBe('member')
  })

  it('@id:companies-360-8 they are removed first: they leave and the owner stays', async () => {
    const { company, asOwner, owner, rosa } = await twoAdmins()
    const raced = raceBefore(PASSING, () =>
      removePerson(env, { company: asOwner, memberId: rosa.memberId }),
    )

    await expect(
      transferOwnership(raced, { company: asOwner, to: rosa.userId }),
    ).rejects.toMatchObject({ code: 'companies.receiver_unavailable' })

    expect(await membershipOf(rosa.memberId)).toBeNull()
    expect(await ownersOf(company)).toEqual([owner.memberId])
  })

  it('@id:companies-360-8 the removal had only read their accesses: it is refused and they own it, inside', async () => {
    const { company, asOwner, owner, rosa } = await twoAdmins()
    const { env: raced } = recording(() => transfer({ ...owner, company }, { userId: rosa.userId }))

    await expect(
      removePerson(raced, { company: asOwner, memberId: rosa.memberId }),
    ).rejects.toMatchObject({ code: 'companies.access_owner' })

    expect(await ownersOf(company)).toEqual([rosa.memberId])
    expect(await membershipOf(rosa.memberId)).toMatchObject({ status: 'active' })
    expect(await shardMemberOf(company, rosa.memberId)).toMatchObject({ status: 'active' })
  })
})
