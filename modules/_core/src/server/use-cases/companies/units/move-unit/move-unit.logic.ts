import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isNameTaken } from '#domain/companies/units/unit-name'
import { checkMove, type MoveCheck } from '#domain/companies/units/unit-tree'
import { unitPlacementRepo } from '../../_repo/units/unit-placement.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import { rowIn } from '../unit-rows.logic'
import { allow, type Company, callerScope, named, now, unitIn } from '../unit-scope.logic'

type Refusal = Extract<MoveCheck, { ok: false }>['reason']

const REFUSALS = {
  root: 'companies.forbidden',
  cycle: 'companies.unit_move_cycle',
  inactive_target: 'companies.unit_inactive_parent',
  same_place: 'companies.invalid_request',
} as const satisfies Record<Refusal, string>

// The unit and its new parent, read with the whole tree, once the caller may move it there: they manage
// the unit and inside the new parent. The move and its preview share it.
export async function movePlace(
  env: GlobalDbEnv,
  { company, id, parentId }: { company: Company; id: string; parentId: string },
) {
  const [scope, units] = await Promise.all([
    callerScope(env, company),
    (await unitTreeRepo(env, company.shardId)).list(company.tenantId),
  ])
  const unit = unitIn(units, id)
  const target = unitIn(units, parentId)
  allow(scope.manage(unit.path) && scope.manageInside(target.path))

  return { scope, units, unit, target, check: checkMove(unit, target) }
}

export function refuse(reason: Refusal): never {
  throw new CompaniesError(REFUSALS[reason])
}

// Whether a unit under `target` already holds the unit's name.
const isTakenUnder = (
  units: readonly { id: string; parentId: string | null; name: string | null }[],
  { unit, target }: { unit: { id: string; name: string | null }; target: { id: string } },
) =>
  isNameTaken(unit.name ?? '', {
    siblings: named(units.filter((other) => other.parentId === target.id)),
    selfId: unit.id,
  })

// The unit and everything inside it, under `parentId`. Never into itself or its branch, into an inactive
// unit, or next to a sibling with its name. When the write refuses it, the tree is read again: a name
// taken since is that 409; any other concurrent change of the paths read refuses it as a cycle.
export async function moveUnit(
  env: GlobalDbEnv,
  {
    company,
    userId,
    id,
    parentId,
  }: { company: Company; userId: string; id: string; parentId: string },
) {
  const { scope, units, unit, target, check } = await movePlace(env, { company, id, parentId })
  if (!check.ok) refuse(check.reason)
  if (isTakenUnder(units, { unit, target })) throw new CompaniesError('companies.unit_name_taken')

  const moved = await (await unitPlacementRepo(env, company.shardId)).move({
    tenantId: company.tenantId,
    unit,
    target,
    at: now(),
    by: userId,
  })
  if (!moved) {
    const fresh = await (await unitTreeRepo(env, company.shardId)).list(company.tenantId)
    if (isTakenUnder(fresh, { unit: unitIn(fresh, unit.id), target }))
      throw new CompaniesError('companies.unit_name_taken')
    throw new CompaniesError('companies.unit_move_cycle')
  }

  return rowIn(env, { company, scope, id: unit.id })
}
