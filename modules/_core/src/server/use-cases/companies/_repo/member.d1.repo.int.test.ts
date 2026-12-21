import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, ownCompany } from '../units/units.test-support'

// Ticket #591: the writes on a membership in DB_GLOBAL #593 and #594 will use: the copy of the main role, the
// membership «leaving», and its removal. Each stays inside its company and says whether it wrote.
//
// The writes do not exist yet: the repo is loaded at run time, so the tests compile and only their `it.fails`
// tests fail until they do. The implementer turns the loader into a plain import, and keeps the shape below as
// the one place to adapt if the final signatures differ.

type MembershipWrites = {
  setMainRole: (input: {
    id: string
    tenantId: string
    mainRole: string | null
    at: string
    by: string
  }) => Promise<boolean>
  setLeaving: (input: { id: string; tenantId: string; at: string; by: string }) => Promise<boolean>
  remove: (input: { id: string; tenantId: string }) => Promise<boolean>
}

async function loadMembershipWrites() {
  const path = './member.d1.repo'
  const module: { memberRepo: (dbs: typeof env) => MembershipWrites } = await import(
    /* @vite-ignore */ path
  )
  return module
}

// The member's row of the company in DB_GLOBAL.
async function membershipRow(memberId: string) {
  return env.DB_GLOBAL.prepare(
    'SELECT tenant_id, status, main_role, updated_at, updated_by FROM core_memberships WHERE id = ?',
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
  const repo = (await loadMembershipWrites()).memberRepo(env)

  return { owner, company, bea, repo }
}

describe('memberRepo.setMainRole', () => {
  it.fails('writes the main role only when it differs, with when and who', async () => {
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

  it.fails('empties the main role, and an empty one again writes nothing', async () => {
    const { owner, company, bea, repo } = await companyWithBea()
    const input = { id: bea.memberId, tenantId: company.id, at: LATER, by: owner.userId }
    await repo.setMainRole({ ...input, mainRole: 'viewer' })

    expect(await repo.setMainRole({ ...input, at: LATEST, mainRole: null })).toBe(true)
    expect((await membershipRow(bea.memberId))?.main_role).toBeNull()
    expect(await repo.setMainRole({ ...input, mainRole: null })).toBe(false)
  })

  it.fails('writes nothing when called for another company', async () => {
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
})

describe('memberRepo.setLeaving', () => {
  it.fails('turns the membership to leaving, with when and who', async () => {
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

  it.fails('writes nothing when called for another company', async () => {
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
  it.fails('removes the membership of that company only, and says whether it removed one', async () => {
    const { company, bea, repo } = await companyWithBea()
    const other = await ownCompany('Contoso')

    expect(await repo.remove({ id: bea.memberId, tenantId: other.company.id })).toBe(false)
    expect(await membershipRow(bea.memberId)).not.toBeNull()
    expect(await repo.remove({ id: bea.memberId, tenantId: company.id })).toBe(true)
    expect(await membershipRow(bea.memberId)).toBeNull()
    expect(await repo.remove({ id: bea.memberId, tenantId: company.id })).toBe(false)
  })
})
