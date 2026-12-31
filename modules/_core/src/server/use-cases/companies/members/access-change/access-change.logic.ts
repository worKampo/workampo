import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessChange,
  type AccessTarget,
  checkAccessChange,
} from '#domain/companies/permissions/access-change/access-change'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { seesPerson } from '#domain/companies/permissions/sees-person/sees-person'
import type { AuditActor, PastChange } from '../../../_shared/_repo/audit-event.d1.repo'
import type { ChangeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import { accessTargetRepo } from '../../_repo/members/access-target.d1.repo'
import type { Role } from '../../_repo/members/member-access-writes.d1.repo'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { CompaniesError } from '../../errors'
import type { Company } from '../../units/units.unit-scope.logic'

// What giving, changing and removing an access share (#593): one read of the shard (giving and changing also read the
// membership in DB_GLOBAL, #594) and the rules of #74, before any write (access-change.write.logic.ts).

// Who calls, as requireMember leaves it on the request, their user and request, which stamp the writes, and how many
// changes the company may make.
export type Caller = {
  company: Company
  permissions: MemberPermissions
  limit: ChangeLimit
} & AuditActor

export type AccessRequest = {
  company: Caller
  memberId: string
  unitId: string
  // The change it undoes, with the role that change left: only while it is still so.
  undoes?: (PastChange & { after: string | null }) | undefined
}

const OWNER = 'owner'

// A write that finds what it read changed reads once more (see `retried`).
const ATTEMPTS = 2

// The roles an access may hold, as the shard stores them; any other is a role nobody holds.
const ROLES: ReadonlySet<string> = new Set<Role>(['owner', 'admin', 'member', 'viewer'])

const isRole = (roleKey: string): roleKey is Role => ROLES.has(roleKey)

export type Read = {
  target: AccessTarget
  userId: string
  unit: { id: string; path: string; isActive: boolean }
  held: { id: string; roleKey: Role; unitPath: string } | undefined
  // Whether nothing else would let the person in: no other access on a unit that is on, seen by the caller or not.
  isLast: boolean
}

// The member, the unit and the member's access on it. A member or a unit that is not of the company is not found, nor is
// someone the caller does not see in Equipo (#721), before any rule says anything else of them. An undo counts the unit
// of its change as one of theirs: removing the only access the caller saw took the person out of their sight.
export async function readTarget(env: GlobalDbEnv, request: AccessRequest) {
  const { company, memberId, unitId, undoes } = request
  const { tenantId, shardId } = company.company
  const read = await (await accessTargetRepo(env, shardId)).read({ tenantId, memberId, unitId })
  if (read.member === undefined || read.unit === undefined)
    throw new CompaniesError('companies.not_found')
  const undone = undoes ? [{ unitPath: read.unit.path, isUnitActive: true }] : []
  if (!seesPerson(company.permissions, [...read.accesses, ...undone]))
    throw new CompaniesError('companies.not_found')
  const held = read.accesses.find((access) => access.unitId === unitId)

  return {
    target: {
      memberId,
      isOwner: read.accesses.some((access) => access.roleKey === OWNER),
      status: read.member.status,
    },
    userId: read.member.userId,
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
    { memberId: caller.company.memberId, permissions: caller.permissions },
    change,
  )
  if (!verdict.ok) throw new CompaniesError(verdict.code)
}

// The access the member must already hold on the unit to change or remove it. Without one, the rules still speak
// first (own, owner, the owner role given, outside the branch), so nothing about the unit shows that they would
// not; then not found, or no longer as the change to undo left it.
export function requireHeld(
  { company: caller, undoes }: AccessRequest,
  { target, unit, held, given }: Pick<Read, 'target' | 'unit' | 'held'> & { given?: string },
) {
  if (held !== undefined) return held
  const access = { roleKey: '', unitPath: unit.path }
  decide(
    caller,
    given === undefined
      ? { kind: 'remove', target, access, isLast: false }
      : { kind: 'change', target, access, roleKey: given },
  )
  throw new CompaniesError(undoes ? 'companies.change_superseded' : 'companies.not_found')
}

// A change whose write found the access or the unit changed since its read is read and decided once more; after
// that, as if what it was asked about did not exist, unless `code` says otherwise.
export async function retried<T>(
  attempt: (isFirst: boolean) => Promise<T | false>,
  code: CompaniesError['code'] = 'companies.not_found',
): Promise<T> {
  for (let count = 0; count < ATTEMPTS; count++) {
    const done = await attempt(count === 0)
    if (done !== false) return done
  }
  throw new CompaniesError(code)
}

// A role the shard cannot store is one nobody holds: the rules refuse it, as they refuse any unknown role.
export function givenRole(caller: Caller, change: AccessChange & { roleKey: string }): Role {
  decide(caller, change)
  if (!isRole(change.roleKey)) throw new CompaniesError('companies.role_not_held')
  return change.roleKey
}
