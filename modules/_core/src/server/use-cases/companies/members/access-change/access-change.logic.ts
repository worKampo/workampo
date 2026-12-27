import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessChange,
  type AccessTarget,
  checkAccessChange,
} from '#domain/companies/permissions/access-change/access-change'
import type { MemberAccess } from '#domain/companies/permissions/can/can'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { accessTargetRepo } from '../../_repo/members/access-target.d1.repo'
import { assignmentWritesRepo } from '../../_repo/members/assignment-writes.d1.repo'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { CompaniesError } from '../../errors'
import { type Company, now } from '../../units/units.unit-scope.logic'

// What giving, changing and removing an access share (#593), for #413 to call: one read of the shard (giving and
// changing also read the membership in DB_GLOBAL, #594), the rules of #74 before any write, then the copy of the
// main role in DB_GLOBAL when the access is on the root (ADR-0072 point 9, companies-447-4), then the shard. At
// most four calls; with requireMember's two, six (the reads and the write once more only when a concurrent change
// met it).

// Who calls, as requireMember leaves it on the request, and their user, who stamps the writes.
export type Caller = { company: Company; access: MemberAccess; userId: string }

export type AccessRequest = { company: Caller; memberId: string; unitId: string }

type Role = 'owner' | 'admin' | 'member' | 'viewer'

const OWNER = 'owner'

// A write that finds what it read changed reads once more (see `retried`).
const ATTEMPTS = 2

// The roles an access may hold, as the shard stores them; any other is a role nobody holds.
const ROLES: ReadonlySet<string> = new Set<Role>(['owner', 'admin', 'member', 'viewer'])

const isRole = (roleKey: string): roleKey is Role => ROLES.has(roleKey)

export type Read = {
  target: AccessTarget
  unit: { id: string; path: string }
  held: { id: string; roleKey: string; unitPath: string } | undefined
  // Whether nothing else would let the person in: no other access on a unit that is on, seen by the caller or not.
  isLast: boolean
}

// The member, the unit and the member's access on it. A member or a unit that is not of the company is not found.
export async function readTarget(env: GlobalDbEnv, { company, memberId, unitId }: AccessRequest) {
  const { tenantId, shardId } = company.company
  const read = await (await accessTargetRepo(env, shardId)).read({ tenantId, memberId, unitId })
  if (read.member === undefined || read.unit === undefined)
    throw new CompaniesError('companies.not_found')
  const held = read.accesses.find((access) => access.unitId === unitId)

  return {
    target: {
      memberId,
      isOwner: read.accesses.some((access) => access.roleKey === OWNER),
      status: read.member.status,
    },
    unit: read.unit,
    held: held && { id: held.id, roleKey: held.roleKey, unitPath: held.unitPath },
    isLast: !read.accesses.some((access) => access.unitId !== unitId && access.isUnitActive),
  } satisfies Read
}

// The member and the unit as giving or changing an access needs them: someone whose removal already started in
// DB_GLOBAL is leaving, even while the shard still says otherwise (the window before its shard write, or after it
// failed), so no access given then outlives the cleanup (#594).
export async function readTargetToGive(env: GlobalDbEnv, input: AccessRequest): Promise<Read> {
  const read = await readTarget(env, input)
  if (read.target.status === 'leaving') return read
  const { tenantId } = input.company.company
  const leaving = await membershipWritesRepo(env).leaving({ id: input.memberId, tenantId })
  return leaving === undefined ? read : { ...read, target: { ...read.target, status: 'leaving' } }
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
  { target, unit, held, given }: Omit<Read, 'isLast'> & { given?: string },
) {
  if (held !== undefined) return held
  const access = { roleKey: '', unitPath: unit.path }
  decide(
    caller,
    given === undefined
      ? { kind: 'remove', target, access, isLast: false }
      : { kind: 'change', target, access, roleKey: given },
  )
  throw new CompaniesError('companies.not_found')
}

// The writes once the rules allowed the change: the main role first when the unit is the root, then the shard, on
// the access the rules saw (changed or removed by its id) or a new one, and only while the unit is still where they
// saw it. False when the shard wrote nothing because that access, that unit or the last access of the person changed
// since the read; the main role then goes back to the one the shard holds.
export async function write(
  env: GlobalDbEnv,
  change: AccessRequest & { read: Read; roleKey: Role | null },
) {
  const isRoot = isRootPath(change.read.unit.path)
  if (isRoot) await copyMainRole(env, { ...change, mainRole: change.roleKey })
  const wrote = await writeShard(env, change)
  if (!wrote && isRoot) {
    const { held } = await readTarget(env, change)
    const mainRole = held && isRole(held.roleKey) ? held.roleKey : null
    await copyMainRole(env, { ...change, mainRole })
  }

  return wrote
}

const copyMainRole = (
  env: GlobalDbEnv,
  { company, memberId, mainRole }: AccessRequest & { mainRole: Role | null },
) =>
  membershipWritesRepo(env).setMainRole({
    id: memberId,
    tenantId: company.company.tenantId,
    mainRole,
    at: now(),
    by: company.userId,
  })

async function writeShard(
  env: GlobalDbEnv,
  {
    company,
    memberId,
    read: { unit, held },
    roleKey,
  }: AccessRequest & { read: Read; roleKey: Role | null },
) {
  const { tenantId, shardId } = company.company
  const at = now()
  const shard = await assignmentWritesRepo(env, shardId)
  const unitPath = unit.path
  if (held === undefined)
    return (
      roleKey !== null &&
      shard.upsert({ tenantId, memberId, unitId: unit.id, unitPath, roleKey, at })
    )
  if (roleKey === null) return shard.remove({ tenantId, id: held.id, unitPath })
  if (held.roleKey === roleKey) return true
  return shard.change({ tenantId, id: held.id, unitPath, roleKey, at })
}

// A change whose write found the access or the unit changed since its read is read and decided once more; after
// that, as if what it was asked about did not exist.
export async function retried(attempt: () => Promise<boolean>) {
  for (let left = ATTEMPTS; left > 0; left--) if (await attempt()) return
  throw new CompaniesError('companies.not_found')
}

// A role the shard cannot store is one nobody holds: the rules refuse it, as they refuse any unknown role.
export function givenRole(caller: Caller, change: AccessChange & { roleKey: string }): Role {
  decide(caller, change)
  if (!isRole(change.roleKey)) throw new CompaniesError('companies.role_not_held')
  return change.roleKey
}
