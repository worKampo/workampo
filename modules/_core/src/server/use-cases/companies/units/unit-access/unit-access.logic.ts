import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { accessOf } from '#domain/companies/units/unit-access'
import { pathIds } from '#domain/companies/units/unit-tree'
import { assignmentRepo } from '../../_repo/assignment.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import {
  activeHolders,
  assignmentsOf,
  byName,
  type Person,
  peopleOf,
  personOf,
} from '../unit-people.logic'
import { activeIds } from '../unit-rows.logic'
import { allow, type Company, callerScope, found, unitIn } from '../unit-scope.logic'

// The «Accesos» tab: who has an access on the unit itself, and who reaches it from a unit above and
// through which, each with their role there. Only for whoever manages inside the unit.
export async function unitAccess(
  env: GlobalDbEnv,
  { company, id }: { company: Company; id: string },
) {
  const [scope, units] = await Promise.all([
    callerScope(env, company),
    (await unitTreeRepo(env, company.shardId)).list(company.tenantId),
  ])
  const unit = unitIn(units, id)
  allow(scope.manageInside(unit.path))

  const holders = activeHolders(
    await (await assignmentRepo(env, company.shardId)).onUnits({
      tenantId: company.tenantId,
      unitIds: pathIds(unit.path),
    }),
    activeIds(units),
  )
  const { here, above } = accessOf(unit.path, assignmentsOf(holders))
  const byPath = new Map(units.map((row) => [row.path, row]))

  return {
    here: peopleOf(holders, { memberIds: here, on: (row) => row.unitPath === unit.path }),
    above: above
      .map(({ memberId, viaPath }) => {
        const via = found(byPath.get(viaPath))
        const person: Person = found(
          personOf(holders, { memberId, on: (row) => row.unitPath === viaPath }),
        )

        // The root's name is a copy of the company's.
        return { person, via: { id: via.id, name: via.name ?? company.name } }
      })
      .sort((a, b) => byName(a.person, b.person)),
  }
}
