import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { branchesOf, type MemberAccess } from '#domain/companies/permissions/can/can'
import { accessOf } from '#domain/companies/units/unit-access/unit-access'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { assignmentRepo } from '../../_repo/assignment.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import {
  activeHolders,
  assignmentsOf,
  byName,
  type Person,
  peopleOf,
  personOf,
} from '../units.unit-people.logic'
import { activeIds } from '../units.unit-rows.logic'
import { type Company, callerScope, found, seePeople, unitIn } from '../units.unit-scope.logic'

// The «Accesos» tab: who has an access on the unit itself, and who reaches it from a unit above and
// through which, each with their role there. Only for whoever sees the unit's people: outside their branches
// the unit's accesses are the 404 of an unknown unit (decision 3 of #74). Someone who reaches it from above may have
// no access in the reader's branches: `isSeen` false says that their record is a 404 for the reader.
export async function unitAccess(
  env: GlobalDbEnv,
  { company, access, id }: { company: Company; access: MemberAccess; id: string },
) {
  const units = await (await unitTreeRepo(env, company.shardId)).list(company.tenantId)
  const unit = unitIn(units, id)
  const scope = callerScope(access)
  scope.require(seePeople(unit.path))

  const repo = await assignmentRepo(env, company.shardId)
  const active = activeIds(units)
  const holders = activeHolders(
    await repo.onUnits({ tenantId: company.tenantId, unitIds: pathIds(unit.path) }),
    active,
  )
  const { here, above } = accessOf(unit.path, assignmentsOf(holders))
  const isHere = (memberId: string) =>
    holders.some((row) => row.memberId === memberId && scope.allows(seePeople(row.unitPath)))
  // Their access may also be on a unit of the reader's branches beside this one: read only when it matters.
  const beside = above.every(({ memberId }) => isHere(memberId))
    ? []
    : activeHolders(
        (
          await Promise.all(
            branchesOf(access, coreModule.actions['core.members.view']).map((path) =>
              repo.inBranch({ tenantId: company.tenantId, path }),
            ),
          )
        ).flat(),
        active,
      )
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
        return {
          person,
          via: { id: via.id, name: via.name ?? company.name },
          isSeen: isHere(memberId) || beside.some((row) => row.memberId === memberId),
        }
      })
      .sort((a, b) => byName(a.person, b.person)),
  }
}
