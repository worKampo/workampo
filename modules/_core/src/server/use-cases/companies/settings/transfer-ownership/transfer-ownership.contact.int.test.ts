import { env } from 'cloudflare:workers'
import { afterEach, expect, it, vi } from 'vitest'
import { ownershipIndexRepo } from '../../_repo/ownership-index.d1.repo'
import { reconcileCopies } from '../../copies/_shared/copies.test-support'
import { membershipOf } from '../../members/_shared/members.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { removeMember } from '../../members/remove-member/remove-member.logic'
import { addMember, ownCompany } from '../../units/units.test-support'
import { transferOwnership } from './transfer-ownership.logic'
import { mainContactsOf, ownersOf, transfer } from './transfer-ownership.test-support'

// Ticket #360: what DB_GLOBAL keeps of the ownership (the main contact and the main roles) follows it.

afterEach(() => {
  vi.restoreAllMocks()
})

it('@id:companies-360-6 the new owner is the only main contact, and the index has both main roles', async () => {
  const { company, owner, rosa } = await northwindWithPeople()
  const other = await ownCompany()

  await transfer({ ...owner, company }, { userId: rosa.userId })

  expect(await mainContactsOf(company)).toEqual([rosa.userId])
  expect(await membershipOf(rosa.memberId)).toEqual({ status: 'active', main_role: 'owner' })
  expect(await membershipOf(owner.memberId)).toEqual({ status: 'active', main_role: 'admin' })
  expect(await mainContactsOf(other.company)).toEqual([other.owner.userId])
})

it('@id:companies-360-9 if the contact fails the ownership has passed, and the daily cron puts it right', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { company, asOwner, owner, rosa } = await northwindWithPeople()

  await transferOwnership(contactsFail(), { company: asOwner, to: rosa.userId })

  expect(await ownersOf(company)).toEqual([rosa.memberId])
  expect(await mainContactsOf(company)).toEqual([owner.userId])
  expect(log.mock.calls).toEqual([
    [JSON.stringify({ event: 'companies.ownership_index_behind', error: 'Error' })],
  ])

  await reconcileCopies(env)

  expect(await mainContactsOf(company)).toEqual([rosa.userId])
  expect(await membershipOf(rosa.memberId)).toMatchObject({ main_role: 'owner' })
  expect(await membershipOf(owner.memberId)).toMatchObject({ main_role: 'admin' })
})

it('@id:companies-360-9 the daily cron also leaves one contact where there were two or none', async () => {
  const { company, owner, rosa } = await northwindWithPeople()
  const other = await ownCompany()
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_company_contact (tenant_id, topic, user_id, created_at) VALUES (?, 'main', ?, ?)",
  )
    .bind(company.id, rosa.userId, '2026-12-20T00:00:00.000Z')
    .run()
  await env.DB_GLOBAL.prepare('DELETE FROM core_company_contact WHERE tenant_id = ?')
    .bind(other.company.id)
    .run()

  await reconcileCopies(env)

  expect(await mainContactsOf(company)).toEqual([owner.userId])
  expect(await mainContactsOf(other.company)).toEqual([other.owner.userId])
})

it('a transfer that reaches DB_GLOBAL after a later one changes nothing of it', async () => {
  const { company, owner, rosa } = await northwindWithPeople()
  const nora = await addMember(company, { name: 'Nora', roles: [{ role: 'admin' }] })
  await transfer({ ...owner, company }, { userId: rosa.userId })
  const at = await instant()
  await transfer({ ...rosa, company }, { userId: nora.userId })

  const first = { tenantId: company.id, from: owner.userId, to: rosa.userId, by: owner.userId }
  await ownershipIndexRepo(env).follow({ ...first, at })

  expect(await mainContactsOf(company)).toEqual([nora.userId])
  expect(await membershipOf(rosa.memberId)).toMatchObject({ main_role: 'admin' })
  expect(await membershipOf(nora.memberId)).toMatchObject({ main_role: 'owner' })
})

it('nor when the later one gave the company back', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { company, asOwner, owner, rosa } = await northwindWithPeople()
  await transferOwnership(contactsFail(), { company: asOwner, to: rosa.userId })
  const at = await instant()
  await transfer({ ...rosa, company }, { userId: owner.userId })

  const first = { tenantId: company.id, from: owner.userId, to: rosa.userId, by: owner.userId }
  await ownershipIndexRepo(env).follow({ ...first, at })

  expect(await mainContactsOf(company)).toEqual([owner.userId])
  expect(await membershipOf(owner.memberId)).toMatchObject({ main_role: 'owner' })
  expect(await membershipOf(rosa.memberId)).toMatchObject({ main_role: 'admin' })
})

it('the daily cron does not undo a transfer made after it read the shard', async () => {
  const { company, owner, rosa } = await northwindWithPeople()
  const answers: number[] = []
  // The first batch of DB_GLOBAL is the read that follows the page of members.
  const raced = beforeGlobalBatch(async () => {
    await instant()
    answers.push((await transfer({ ...owner, company }, { userId: rosa.userId })).status)
  })

  await reconcileCopies(raced)

  expect(answers).toEqual([204])
  expect(await mainContactsOf(company)).toEqual([rosa.userId])
  expect(await membershipOf(rosa.memberId)).toMatchObject({ main_role: 'owner' })
  expect(await membershipOf(owner.memberId)).toMatchObject({ main_role: 'admin' })
})

// The transfer took its date before the removal read the shard, which still had the old owner.
it.each(['before', 'after'])(
  'someone removed during a transfer does not bring the old owner back: DB_GLOBAL written %s them',
  async (order) => {
    const { company, asOwner, owner, rosa, luis } = await northwindWithPeople()
    const at = await instant()
    const passed = { tenantId: company.id, from: owner.userId, to: rosa.userId, by: owner.userId }
    const follow = () => ownershipIndexRepo(env).follow({ ...passed, at })
    const removal = { company: asOwner, memberId: luis.memberId }

    await removeMember(order === 'before' ? beforeGlobalBatch(follow) : env, removal)
    if (order === 'after') await follow()

    expect(await mainContactsOf(company)).toEqual([rosa.userId])
  },
)

// Now, with whatever comes next at a later millisecond.
async function instant() {
  const at = new Date().toISOString()
  await new Promise((resolve) => setTimeout(resolve, 5))

  return at
}

// `env` whose DB_GLOBAL runs `meanwhile` once, right before its first batch.
function beforeGlobalBatch(meanwhile: () => Promise<unknown>) {
  let pending = true

  return {
    ...env,
    DB_GLOBAL: new Proxy(env.DB_GLOBAL, {
      get(target, prop) {
        if (prop === 'batch')
          return async (statements: D1PreparedStatement[]) => {
            const isFirst = pending
            pending = false
            if (isFirst) await meanwhile()

            return target.batch(statements)
          }
        const value = Reflect.get(target, prop, target)

        return typeof value === 'function' ? value.bind(target) : value
      },
    }),
  }
}

// `env` whose DB_GLOBAL refuses to write a contact, as a failure between the two databases would.
const contactsFail = () => ({
  ...env,
  DB_GLOBAL: new Proxy(env.DB_GLOBAL, {
    get(target, prop) {
      if (prop === 'prepare')
        return (query: string) => {
          if (/"core_company_contact"/.test(query)) throw new Error('database unavailable')

          return target.prepare(query)
        }
      const value = Reflect.get(target, prop, target)

      return typeof value === 'function' ? value.bind(target) : value
    },
  }),
})
