import { env } from 'cloudflare:workers'
import { asCaller } from '../units/units.shard.test-support'
import type { Company } from '../units/units.test-support'

// Ticket #74: the logic of giving, changing and removing accesses and of removing a member, which no route calls
// yet (#413 and #414 will), and the rows of both databases its tests read. The logic does not exist yet: each
// use case is loaded at run time, so the tests compile and only their `it.fails` tests fail until it does. The
// implementer turns the loaders into plain imports, and keeps the calls below as the one place to adapt if the
// final signatures differ from these.

type Caller = Awaited<ReturnType<typeof asCaller>>

type AccessInput = { company: Caller; memberId: string; unitId: string }

type GiveAccess = (dbs: typeof env, input: AccessInput & { roleKey: string }) => Promise<unknown>
type ChangeAccess = GiveAccess
type RemoveAccess = (dbs: typeof env, input: AccessInput) => Promise<unknown>
type RemoveMember = (
  dbs: typeof env,
  input: { company: Caller; memberId: string },
) => Promise<unknown>
type FinishRemoval = (
  dbs: typeof env,
  input: { tenantId: string; shardId: string; memberId: string },
) => Promise<unknown>

async function load<T>(path: string): Promise<T> {
  const module: T = await import(/* @vite-ignore */ path)
  return module
}

export const loadGiveAccess = () =>
  load<{ giveAccess: GiveAccess }>('./give-access/give-access.logic')
export const loadChangeAccess = () =>
  load<{ changeAccess: ChangeAccess }>('./change-access/change-access.logic')
export const loadRemoveAccess = () =>
  load<{ removeAccess: RemoveAccess }>('./remove-access/remove-access.logic')
export const loadRemoveMember = () =>
  load<{ removeMember: RemoveMember; finishRemoval: FinishRemoval }>(
    './remove-member/remove-member.logic',
  )

// The company as the logic receives it, called by `person`.
export const as = (company: Company, person: { userId: string }) => asCaller(company, person.userId)

// The member's accesses in the shard, by unit, each with its role and when it was created.
export async function accessesOf(company: Company, memberId: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT unit_id, role_key, created_at FROM core_assignments WHERE tenant_id = ? AND member_id = ? ORDER BY unit_id, role_key',
  )
    .bind(company.id, memberId)
    .all<{ unit_id: string; role_key: string; created_at: string }>()

  return results
}

// Every access of the company, to check that a refused change left everything as it was.
export async function allAccesses(company: Company) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT id, member_id, role_key, unit_id, created_at FROM core_assignments WHERE tenant_id = ? ORDER BY id',
  )
    .bind(company.id)
    .all()

  return results
}

// The member's row of the company in DB_GLOBAL: status and the copy of the main role.
export async function membershipOf(memberId: string) {
  return env.DB_GLOBAL.prepare('SELECT status, main_role FROM core_memberships WHERE id = ?')
    .bind(memberId)
    .first<{ status: string; main_role: string | null }>()
}

// The member's row in the shard.
export async function shardMemberOf(company: Company, memberId: string) {
  return env.DB_SHARD_1.prepare('SELECT status FROM core_members WHERE tenant_id = ? AND id = ?')
    .bind(company.id, memberId)
    .first<{ status: string }>()
}

// An access written straight into the shard, created at `createdAt`.
export async function insertAccess(
  company: Company,
  {
    memberId,
    roleKey,
    unitId,
    createdAt,
  }: { memberId: string; roleKey: string; unitId: string; createdAt: string },
) {
  await env.DB_SHARD_1.prepare(
    'INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), company.id, memberId, roleKey, unitId, createdAt)
    .run()
}
