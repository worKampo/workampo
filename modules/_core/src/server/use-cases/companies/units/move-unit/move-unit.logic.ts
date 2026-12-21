import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { moveDiff } from '#domain/companies/units/unit-access'
import { isNameTaken } from '#domain/companies/units/unit-name'
import { checkMove, isInside, type MoveCheck, pathIds } from '#domain/companies/units/unit-tree'
import { assignmentRepo } from '../../_repo/assignment.d1.repo'
import { unitPlacementRepo } from '../../_repo/units/unit-placement.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import { activeHolders, assignmentsOf, type Person, peopleOf } from '../unit-people.logic'
import { confirmMark } from '../unit-preview-mark.logic'
import { activeIds, rowIn } from '../unit-rows.logic'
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

type Place = Awaited<ReturnType<typeof movePlace>>

// Who would lose the access to the unit (they reach it only through where it is) and who would gain it (through
// the new place). The preview shows it, and the move goes ahead only while it is still what the preview showed.
export async function moveEffect(
  env: GlobalDbEnv,
  { company, units, unit, target }: Pick<Place, 'units' | 'unit' | 'target'> & { company: Company },
): Promise<{ loses: Person[]; gains: Person[] }> {
  const unitIds = [...new Set([...pathIds(unit.path), ...pathIds(target.path)])]
  const holders = activeHolders(
    await (await assignmentRepo(env, company.shardId)).onUnits({
      tenantId: company.tenantId,
      unitIds,
    }),
    activeIds(units),
  )
  const { loses, gains } = moveDiff(
    { unitPath: unit.path, newParentPath: target.path },
    assignmentsOf(holders),
  )

  return {
    // Their role where the access came from: above the unit now, or at or above the new place.
    loses: peopleOf(holders, { memberIds: loses, on: (row) => isInside(unit.path, row.unitPath) }),
    gains: peopleOf(holders, {
      memberIds: gains,
      on: (row) => row.unitPath === target.path || isInside(target.path, row.unitPath),
    }),
  }
}

// What the mark of a move's preview is made of: the people it names, not their names or roles.
export const moveMarkParts = ({ loses, gains }: { loses: Person[]; gains: Person[] }) => ({
  loses: loses.map((person) => person.memberId),
  gains: gains.map((person) => person.memberId),
})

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
// unit, or next to a sibling with its name, and only while who loses and gains the access is what the preview
// the person saw said (`previewMark`). When the write refuses it, the tree is read again: a name taken since
// is that 409; any other concurrent change of the paths read refuses it as a cycle.
export async function moveUnit(
  env: GlobalDbEnv,
  {
    company,
    userId,
    id,
    parentId,
    previewMark,
  }: { company: Company; userId: string; id: string; parentId: string; previewMark: string },
) {
  const { scope, units, unit, target, check } = await movePlace(env, { company, id, parentId })
  if (!check.ok) refuse(check.reason)
  if (isTakenUnder(units, { unit, target })) throw new CompaniesError('companies.unit_name_taken')
  await confirmMark(
    previewMark,
    moveMarkParts(await moveEffect(env, { company, units, unit, target })),
  )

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
