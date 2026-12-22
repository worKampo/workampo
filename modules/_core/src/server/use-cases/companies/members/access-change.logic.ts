import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessChange,
  type AccessTarget,
  checkAccessChange,
} from '#domain/companies/permissions/access-change'
import type { MemberAccess } from '#domain/companies/permissions/can'
import { isRootPath } from '#domain/companies/units/unit-tree'
import { accessTargetRepo } from '../_repo/members/access-target.d1.repo'
import { assignmentWritesRepo } from '../_repo/members/assignment-writes.d1.repo'
import { membershipWritesRepo } from '../_repo/members/membership-writes.d1.repo'
import { CompaniesError } from '../errors'
import { type Company, now } from '../units/unit-scope.logic'

// What giving, changing and removing an access share (#593), for #413 to call: one read of the shard, the rules of
// #74 before any write, then the copy of the main role in DB_GLOBAL when the access is on the root (ADR-0072
// point 9, companies-447-4), then the shard. Three calls; with requireMember's two, five.

// Who calls, as requireMember leaves it on the request, and their user, who stamps the writes.
export type Caller = { company: Company; access: MemberAccess; userId: string }

export type AccessRequest = { company: Caller; memberId: string; unitId: string }

type Role = 'owner' | 'admin' | 'member' | 'viewer'

const OWNER = 'owner'

// The roles an access may hold, as the shard stores them; any other is a role nobody holds.
const ROLES: ReadonlySet<string> = new Set<Role>(['owner', 'admin', 'member', 'viewer'])

const isRole = (roleKey: string): roleKey is Role => ROLES.has(roleKey)

export type Read = {
  target: AccessTarget
  unit: { id: string; path: string }
  held: { roleKey: string; unitPath: string } | undefined
}

// The member, the unit and the member's access on it. A member or a unit that is not of the company is not found.
export async function readTarget(env: GlobalDbEnv, { company, memberId, unitId }: AccessRequest) {
  const { tenantId, shardId } = company.company
  const read = await (await accessTargetRepo(env, shardId)).read({ tenantId, memberId, unitId })
  if (read.member === undefined || read.unit === undefined)
    throw new CompaniesError('companies.not_found')
  const held = read.accesses.find((access) => access.unitId === unitId)

  return {
    target: { memberId, isOwner: read.accesses.some((access) => access.roleKey === OWNER) },
    unit: read.unit,
    held: held && { roleKey: held.roleKey, unitPath: held.unitPath },
  } satisfies Read
}

export function decide(caller: Caller, change: AccessChange) {
  const verdict = checkAccessChange(
    { memberId: caller.company.memberId, access: caller.access },
    change,
  )
  if (!verdict.ok) throw new CompaniesError(verdict.code)
}

// The access the member must already hold on the unit to change or remove it. Without one, the rules still speak
// first (own, owner, the owner role given, outside the branch), so nothing about the unit shows that they would
// not; then not found.
export function requireHeld(
  caller: Caller,
  { target, unit, held, given }: Read & { given?: string },
) {
  if (held !== undefined) return held
  const access = { roleKey: '', unitPath: unit.path }
  decide(
    caller,
    given === undefined
      ? { kind: 'remove', target, access }
      : { kind: 'change', target, access, roleKey: given },
  )
  throw new CompaniesError('companies.not_found')
}

// The writes once the rules allowed the change: the main role first when the unit is the root, then the shard.
export async function write(
  env: GlobalDbEnv,
  {
    company,
    memberId,
    unit,
    roleKey,
  }: AccessRequest & { unit: Read['unit']; roleKey: Role | null },
) {
  const { tenantId, shardId } = company.company
  const at = now()
  if (isRootPath(unit.path))
    await membershipWritesRepo(env).setMainRole({
      id: memberId,
      tenantId,
      mainRole: roleKey,
      at,
      by: company.userId,
    })
  const shard = await assignmentWritesRepo(env, shardId)
  if (roleKey === null) await shard.remove({ tenantId, memberId, unitId: unit.id })
  else await shard.upsert({ tenantId, memberId, unitId: unit.id, roleKey, at })
}

// A role the shard cannot store is one nobody holds: the rules refuse it, as they refuse any unknown role.
export function givenRole(caller: Caller, change: AccessChange & { roleKey: string }): Role {
  decide(caller, change)
  if (!isRole(change.roleKey)) throw new CompaniesError('companies.role_not_held')
  return change.roleKey
}
