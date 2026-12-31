import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { entriesOf, onlyEntry } from '../../history/history.test-support'
import {
  inviteOne,
  itemFor,
  memberEmail,
} from '../../invitations/_shared/invitations-api.test-support'
import {
  accessesOf,
  as,
  membershipOf,
  recording,
  setLeaving,
  shardMemberOf,
  shardMemberWriteFails,
} from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import { leaveCompany } from '../leave-company/leave-company.logic'
import { removeMember, removePerson } from '../remove-member/remove-member.logic'
import { finishRemovals } from './finish-removals.logic'

// Ticket #414 (E2b): what the daily cron does with the removals left halfway.

const HOUR_MS = 60 * 60 * 1000
const inAnHour = () => new Date(Date.now() + HOUR_MS)

beforeEach(async () => {
  // What another test left halfway is never one of the few a run takes.
  await env.DB_GLOBAL.prepare(
    "UPDATE core_user_membership SET updated_at = '2099-01-01T00:00:00.000Z' WHERE status = 'leaving'",
  ).run()
})

afterEach(() => {
  vi.restoreAllMocks()
})

it('@id:companies-414-12 ends a removal whose cleanup failed, and the person can be invited again', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { company, tree, owner, marta } = await northwindWithPeople()
  const email = await memberEmail(company, marta)
  await removePerson(shardMemberWriteFails('delete'), {
    company: await as(company, owner),
    memberId: marta.memberId,
  })
  expect(await membershipOf(marta.memberId)).toMatchObject({ status: 'leaving' })

  await finishRemovals(env, inAnHour())

  expect(await membershipOf(marta.memberId)).toBeNull()
  expect(await shardMemberOf(company, marta.memberId)).toBeNull()
  expect(await accessesOf(company, marta.memberId)).toEqual([])
  onlyEntry(await entriesOf(company.id), 'core.members.removed')
  const invited = await inviteOne(
    { token: owner.token, company },
    { ...itemFor(tree.sedeNorte.id), email },
  )
  expect(invited.email).toBe(email)
})

it('ends one the shard never got to know, and leaves its entry by who removed them', async () => {
  const { company, owner, marta } = await northwindWithPeople()
  await expect(
    removeMember(shardMemberWriteFails('update'), {
      company: await as(company, owner),
      memberId: marta.memberId,
    }),
  ).rejects.toThrow()
  expect(await shardMemberOf(company, marta.memberId)).toMatchObject({ status: 'active' })

  await finishRemovals(env, inAnHour())

  expect(await membershipOf(marta.memberId)).toBeNull()
  expect(onlyEntry(await entriesOf(company.id), 'core.members.removed')).toMatchObject({
    actor_id: owner.userId,
    target_id: marta.userId,
  })
})

it('ends the leaving of who left on their own, and the history says they left', async () => {
  const { company, marta } = await northwindWithPeople()
  await expect(
    leaveCompany(shardMemberWriteFails('update'), await as(company, marta)),
  ).rejects.toThrow()

  await finishRemovals(env, inAnHour())

  expect(await membershipOf(marta.memberId)).toBeNull()
  const entries = await entriesOf(company.id)
  expect(onlyEntry(entries, 'core.members.left')).toMatchObject({
    actor_id: marta.userId,
    target_id: marta.userId,
  })
  expect(entries.map(({ action }) => action)).not.toContain('core.members.removed')
})

it('leaves alone a removal of a moment ago, which may still be under way', async () => {
  const { company, marta } = await northwindWithPeople()
  await setLeaving(company, marta.memberId)

  await finishRemovals(env, new Date())

  expect(await membershipOf(marta.memberId)).toMatchObject({ status: 'leaving' })
})

it('@id:companies-360-8 never removes who holds the ownership, and lets them in again', async () => {
  const { company, owner } = await northwindWithPeople()
  const membership = await env.DB_GLOBAL.prepare(
    "UPDATE core_user_membership SET status = 'leaving' WHERE tenant_id = ? AND user_id = ? RETURNING id",
  )
    .bind(company.id, owner.userId)
    .first<{ id: string }>()
  const memberId = membership?.id ?? ''

  await finishRemovals(env, inAnHour())

  expect(await shardMemberOf(company, memberId)).toMatchObject({ status: 'active' })
  expect(await accessesOf(company, memberId)).toHaveLength(1)
  expect(await membershipOf(memberId)).toMatchObject({ status: 'active' })
})

it('one that fails does not stop the others nor the cron, and says nothing of who', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { company, marta, luis } = await northwindWithPeople()
  await setLeaving(company, marta.memberId)
  await setLeaving(company, luis.memberId)

  await finishRemovals(shardMemberWriteFails('delete', 1), inAnHour())

  const left = [await membershipOf(marta.memberId), await membershipOf(luis.memberId)]
  expect(left.filter((membership) => membership === null)).toHaveLength(1)
  expect(log.mock.calls).toEqual([
    [JSON.stringify({ event: 'members.removal_unfinished', error: 'Error' })],
  ])
})

it('takes two people a run, and never spends more queries than it says', async () => {
  const { company, marta, luis, bea } = await northwindWithPeople()
  for (const person of [marta, luis, bea]) await setLeaving(company, person.memberId)
  const recorded = recording()

  const spent = await finishRemovals(recorded.env, inAnHour())

  expect(spent).toBe(11)
  expect(recorded.calls.length).toBeLessThanOrEqual(spent)
  const left = [marta, luis, bea].map(({ memberId }) => membershipOf(memberId))
  expect((await Promise.all(left)).filter((membership) => membership !== null)).toHaveLength(1)
})

it('with nobody leaving it spends the one that asks', async () => {
  expect(await finishRemovals(env, inAnHour())).toBe(1)
})
