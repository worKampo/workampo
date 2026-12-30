import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, ownCompany } from '../../units/units.test-support'
import { membershipWritesRepo } from './membership-writes.d1.repo'

// Tickets #591 and #594: the writes on a membership in DB_GLOBAL: the copy of the main role, the membership
// «leaving», when and by whom it started leaving, and its removal, only once it is leaving (a stray cleanup never
// removes an active member). Each stays inside its company and says whether it wrote.

// The member's row of the company in DB_GLOBAL.
async function membershipRow(memberId: string) {
  return env.DB_GLOBAL.prepare(
    'SELECT tenant_id, status, main_role, updated_at, updated_by FROM core_user_membership WHERE id = ?',
  )
    .bind(memberId)
    .first<{
      tenant_id: string
      status: string
      main_role: string | null
      updated_at: string
      updated_by: string
    }>()
}

const AT = '2026-12-20T00:00:00.000Z' // what `addMember` writes
const LATER = '2026-12-22T10:00:00.000Z'
const LATEST = '2026-12-23T10:00:00.000Z'

async function companyWithBea() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const bea = await addMember(company, { name: 'Bea', roles: [] })
  const repo = membershipWritesRepo(env)

  return { owner, company, bea, repo }
}

describe('memberRepo.setMainRole', () => {
  it('writes the main role only when it differs, with when and who', async () => {
    const { owner, company, bea, repo } = await companyWithBea()
    const input = { id: bea.memberId, tenantId: company.id, at: LATER, by: owner.userId }

    expect(await repo.setMainRole({ ...input, mainRole: 'admin' })).toBe(true)
    expect(await membershipRow(bea.memberId)).toEqual(
      expect.objectContaining({ main_role: 'admin', updated_at: LATER, updated_by: owner.userId }),
    )
    expect(await repo.setMainRole({ ...input, at: LATEST, mainRole: 'admin' })).toBe(false)
    expect(await membershipRow(bea.memberId)).toEqual(
      expect.objectContaining({ main_role: 'admin', updated_at: LATER }),
    )
  })

  it('empties the main role, and an empty one again writes nothing', async () => {
    const { owner, company, bea, repo } = await companyWithBea()
    const input = { id: bea.memberId, tenantId: company.id, at: LATER, by: owner.userId }
    await repo.setMainRole({ ...input, mainRole: 'viewer' })

    expect(await repo.setMainRole({ ...input, at: LATEST, mainRole: null })).toBe(true)
    expect((await membershipRow(bea.memberId))?.main_role).toBeNull()
    expect(await repo.setMainRole({ ...input, mainRole: null })).toBe(false)
  })

  it('writes nothing when called for another company', async () => {
    const { owner, bea, repo } = await companyWithBea()
    const other = await ownCompany('Contoso')

    const wrote = await repo.setMainRole({
      id: bea.memberId,
      tenantId: other.company.id,
      mainRole: 'admin',
      at: LATER,
      by: owner.userId,
    })

    expect(wrote).toBe(false)
    expect(await membershipRow(bea.memberId)).toEqual(
      expect.objectContaining({ main_role: null, updated_at: AT }),
    )
  })
  it('never writes a membership leaving: the instant its removal started stays the cleanup’s', async () => {
    const { owner, company, bea, repo } = await companyWithBea()
    const key = { id: bea.memberId, tenantId: company.id, by: owner.userId }
    await repo.setLeaving({ ...key, at: LATER })

    expect(await repo.setMainRole({ ...key, at: LATEST, mainRole: 'admin' })).toBe(false)
    expect(await membershipRow(bea.memberId)).toEqual(
      expect.objectContaining({ main_role: null, updated_at: LATER }),
    )
  })
})

describe('memberRepo.setLeaving', () => {
  it('turns the membership to leaving, with when and who', async () => {
    const { owner, company, bea, repo } = await companyWithBea()

    const wrote = await repo.setLeaving({
      id: bea.memberId,
      tenantId: company.id,
      at: LATER,
      by: owner.userId,
    })

    expect(wrote).toBe(true)
    expect(await membershipRow(bea.memberId)).toEqual(
      expect.objectContaining({ status: 'leaving', updated_at: LATER, updated_by: owner.userId }),
    )
  })

  it('writes nothing when called for another company', async () => {
    const { owner, bea, repo } = await companyWithBea()
    const other = await ownCompany('Contoso')

    expect(
      await repo.setLeaving({
        id: bea.memberId,
        tenantId: other.company.id,
        at: LATER,
        by: owner.userId,
      }),
    ).toBe(false)
    expect((await membershipRow(bea.memberId))?.status).toBe('active')
  })
})

describe('memberRepo.remove', () => {
  it('removes the leaving membership of that company only, and says whether it removed one', async () => {
    const { owner, company, bea, repo } = await companyWithBea()
    const other = await ownCompany('Contoso')
    await repo.setLeaving({ id: bea.memberId, tenantId: company.id, at: LATER, by: owner.userId })

    expect(await repo.remove({ id: bea.memberId, tenantId: other.company.id })).toBe(false)
    expect(await membershipRow(bea.memberId)).not.toBeNull()
    expect(await repo.remove({ id: bea.memberId, tenantId: company.id })).toBe(true)
    expect(await membershipRow(bea.memberId)).toBeNull()
    expect(await repo.remove({ id: bea.memberId, tenantId: company.id })).toBe(false)
  })

  for (const status of ['active', 'suspended'] as const)
    it(`never removes a ${status} membership: only a leaving one`, async () => {
      const { company, bea, repo } = await companyWithBea()
      await env.DB_GLOBAL.prepare('UPDATE core_user_membership SET status = ? WHERE id = ?')
        .bind(status, bea.memberId)
        .run()

      expect(await repo.remove({ id: bea.memberId, tenantId: company.id })).toBe(false)
      expect((await membershipRow(bea.memberId))?.status).toBe(status)
    })
})

describe('membershipRepo.restore', () => {
  it('puts back a leaving membership only while it carries the same instant and author', async () => {
    const { owner, company, bea } = await companyWithBea()
    const other = await ownCompany('Contoso')
    const repo = membershipWritesRepo(env)
    const key = { id: bea.memberId, tenantId: company.id }
    await repo.setLeaving({ ...key, at: LATER, by: owner.userId })

    expect(await repo.restore({ ...key, at: LATEST, by: owner.userId, status: 'active' })).toBe(
      false,
    )
    expect(
      await repo.restore({ ...key, at: LATER, by: crypto.randomUUID(), status: 'active' }),
    ).toBe(false)
    expect(
      await repo.restore({
        ...key,
        tenantId: other.company.id,
        at: LATER,
        by: owner.userId,
        status: 'active',
      }),
    ).toBe(false)
    expect((await membershipRow(bea.memberId))?.status).toBe('leaving')
    expect(await repo.restore({ ...key, at: LATER, by: owner.userId, status: 'active' })).toBe(true)
    expect((await membershipRow(bea.memberId))?.status).toBe('active')
  })
})

describe('membershipRepo.leaving', () => {
  it('@id:companies-74-18 is the instant and the user setLeaving wrote, which a second setLeaving does not move', async () => {
    const { owner, company, bea } = await companyWithBea()
    const repo = membershipWritesRepo(env)
    const leaving = { id: bea.memberId, tenantId: company.id, by: owner.userId }
    await repo.setLeaving({ ...leaving, at: LATER })
    await repo.setLeaving({ ...leaving, at: LATEST })

    expect(await repo.leaving({ id: bea.memberId, tenantId: company.id })).toEqual({
      at: LATER,
      by: owner.userId,
    })
  })

  it('is undefined for an active membership, one of another company, or none', async () => {
    const { owner, company, bea } = await companyWithBea()
    const other = await ownCompany('Contoso')
    const repo = membershipWritesRepo(env)

    expect(await repo.leaving({ id: bea.memberId, tenantId: company.id })).toBeUndefined()
    await repo.setLeaving({ id: bea.memberId, tenantId: company.id, at: LATER, by: owner.userId })
    expect(await repo.leaving({ id: bea.memberId, tenantId: other.company.id })).toBeUndefined()
    expect(await repo.leaving({ id: crypto.randomUUID(), tenantId: company.id })).toBeUndefined()
  })

  it('is undefined once the membership is removed', async () => {
    const { owner, company, bea } = await companyWithBea()
    const repo = membershipWritesRepo(env)
    await repo.setLeaving({ id: bea.memberId, tenantId: company.id, at: LATER, by: owner.userId })
    await repo.remove({ id: bea.memberId, tenantId: company.id })

    expect(await repo.leaving({ id: bea.memberId, tenantId: company.id })).toBeUndefined()
  })
})
