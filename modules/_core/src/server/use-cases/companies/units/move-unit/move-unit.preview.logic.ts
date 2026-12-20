import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { moveDiff } from '#domain/companies/units/unit-access'
import { isInside, pathIds } from '#domain/companies/units/unit-tree'
import { assignmentRepo } from '../../_repo/assignment.d1.repo'
import { activeHolders, assignmentsOf, type Person, peopleOf } from '../unit-people.logic'
import { activeIds } from '../unit-rows.logic'
import type { Company } from '../unit-scope.logic'
import { movePlace, refuse } from './move-unit.logic'

// Who would lose the access to the unit (they reach it only through where it is) and who would gain it
// (through the new place), served only to whoever may make that move. The same place changes nothing.
export async function previewMove(
  env: GlobalDbEnv,
  { company, id, parentId }: { company: Company; id: string; parentId: string },
): Promise<{ loses: Person[]; gains: Person[] }> {
  const { units, unit, target, check } = await movePlace(env, { company, id, parentId })
  if (!check.ok && check.reason === 'same_place') return { loses: [], gains: [] }
  if (!check.ok) refuse(check.reason)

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
