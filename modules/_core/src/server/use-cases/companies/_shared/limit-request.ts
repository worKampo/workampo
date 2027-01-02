import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { Usage } from '#domain/_shared/platform-setting/platform-setting'
import { branchesOf } from '#domain/companies/permissions/can/can'
import { seesPerson } from '#domain/companies/permissions/sees-person/sees-person'
import { standingOf } from '#domain/companies/platform-settings/limit-request/limit-request'
import { isInside } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import {
  type LimitRequestRow,
  limitRequestRepo,
} from '../_repo/platform-settings/limit-request.d1.repo'
import { readMemberPermissions } from '../member-permissions'
import type { CompanyVariables } from '../require-member.middleware'

// What whoever reaches a limit reads of its last request: who is waiting for more, or why it was left as it is.
export type LimitRequest =
  | { status: 'waiting'; at: string; by: { name: string | null; isMe: boolean } }
  | { status: 'declined'; answer: string }

export function limitRequestView(
  request: LimitRequestRow,
  { max, userId }: { max: number | null; userId: string },
): LimitRequest | null {
  const standing = standingOf(request, max)
  if (standing === 'waiting')
    return {
      status: 'waiting',
      at: request.createdAt,
      by: { name: request.requesterName, isMe: request.requestedBy === userId },
    }

  return standing === null ? null : { status: 'declined', answer: request.answer ?? '' }
}

// A person's own limit with its request.
export async function withOwnRequest<U extends Usage>(
  env: GlobalDbEnv,
  { usage, key, userId }: { usage: U; key: string; userId: string },
) {
  const latest = await limitRequestRepo(env).latest({ key, owner: { tenantId: null, userId } })

  return {
    ...usage,
    request: latest ? limitRequestView(latest, { max: usage.max, userId }) : null,
  }
}

// A limit of the company with its request. Who asked is named only to whoever sees that person or is below them, as in
// the accesses of a unit: someone who is only in another branch is never named (#592).
export async function withCompanyRequest<U extends Usage>(
  env: GlobalDbEnv,
  { usage, key, userId, ...caller }: CompanyVariables & { usage: U; key: string; userId: string },
) {
  const { tenantId } = caller.company
  const latest = await limitRequestRepo(env).latest({ key, owner: { tenantId, userId: null } })
  const request = latest ? limitRequestView(latest, { max: usage.max, userId }) : null
  if (!latest || request?.status !== 'waiting' || request.by.isMe) return { ...usage, request }
  const isNamed = await mayName(env, { ...caller, requestedBy: latest.requestedBy })

  return {
    ...usage,
    request: isNamed ? request : { ...request, by: { ...request.by, name: null } },
  }
}

async function mayName(
  env: GlobalDbEnv,
  { company, permissions, requestedBy }: CompanyVariables & { requestedBy: string },
) {
  const { tenantId, shardId } = company
  const requester = await readMemberPermissions(env, { tenantId, shardId, userId: requestedBy })
  const held = (requester?.permissions.accesses ?? []).map(({ reach }) => ({
    unitPath: reach.path,
    isUnitActive: reach.isActive,
  }))
  const branches = branchesOf(permissions, coreModule.actions['core.members.view'])
  const isAbove = held.some(
    ({ unitPath, isUnitActive }) =>
      isUnitActive && branches.some((branch) => isInside(branch, unitPath)),
  )

  return isAbove || seesPerson(permissions, held)
}
