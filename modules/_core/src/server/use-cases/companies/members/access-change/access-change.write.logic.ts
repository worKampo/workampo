import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { countChange } from '../../../_shared/rate-limit/company-change/company-change'
import { pastChangeRepo } from '../../_repo/history/past-change.d1.repo'
import { memberAccessWritesRepo, type Role } from '../../_repo/members/member-access-writes.d1.repo'
import { membershipWritesRepo } from '../../_repo/members/membership-writes.d1.repo'
import { CompaniesError } from '../../errors'
import { now } from '../../units/units.unit-scope.logic'
import { type AccessRequest, type Caller, type Read, readTarget } from './access-change.logic'

type Written = { id: string; action: string }[]

type Change = AccessRequest & {
  read: Read
  // The role the access is left with; null to remove it.
  roleKey: Role | null
  isFirst: boolean
}

// The writes once the rules allowed the change: the copy of the main role in DB_GLOBAL first when the unit is the root
// (ADR-0072 point 9, companies-447-4), then the shard. The entries it left in the history: none when the access already
// was so, which is not a change to count either. False when the shard wrote nothing because the access, the unit or the
// last access of the person changed since the read; the main role then goes back to the one the shard holds.
export async function writeAccess(env: GlobalDbEnv, change: Change): Promise<Written | false> {
  const { company, undoes, read, roleKey, isFirst } = change
  const { tenantId } = company.company
  const current = read.held?.roleKey ?? null
  if (undoes) await refuseSuperseded(env, { company, current, undoes })
  if (current === roleKey) return []

  if (isFirst) await countChange(env, { tenantId, area: 'accesses', limit: company.limit })
  const isRoot = isRootPath(read.unit.path)
  if (isRoot) await copyMainRole(env, change)
  const written = await writeShard(env, change)
  if (written.length > 0) return written
  if (isRoot) {
    const { held } = await readTarget(env, change)
    await copyMainRole(env, { ...change, roleKey: held?.roleKey ?? null })
  }

  return false
}

// Only the last change of that access is undone, and only while it is as that change left it.
export async function refuseSuperseded(
  env: GlobalDbEnv,
  {
    company,
    current,
    undoes,
  }: { company: Caller; current: string | null; undoes: NonNullable<AccessRequest['undoes']> },
) {
  const { tenantId, shardId } = company.company
  const past = await pastChangeRepo(env, shardId)
  if (current !== undoes.after || !(await past.isLast({ tenantId, change: undoes })))
    throw new CompaniesError('companies.change_superseded')
}

const copyMainRole = (env: GlobalDbEnv, { company, memberId, roleKey }: Change) =>
  membershipWritesRepo(env).setMainRole({
    id: memberId,
    tenantId: company.company.tenantId,
    mainRole: roleKey,
    at: now(),
    by: company.userId,
  })

async function writeShard(env: GlobalDbEnv, { company, memberId, read, roleKey, undoes }: Change) {
  const { tenantId, shardId } = company.company

  return (await memberAccessWritesRepo(env, shardId)).write({
    tenantId,
    person: { memberId, userId: read.userId },
    unit: read.unit,
    from: read.held ?? null,
    to: roleKey,
    at: now(),
    by: { userId: company.userId, requestId: company.requestId },
    undoes,
  })
}
