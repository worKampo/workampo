import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { accessOf } from '#domain/companies/units/unit-access/unit-access'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { memberAccessRepo } from '../../_repo/member-access.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import {
  activeHolders,
  byName,
  memberAccessesOf,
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
  { company, permissions, id }: { company: Company; permissions: MemberPermissions; id: string },
) {
  const units = await (await unitTreeRepo(env, company.shardId)).list(company.tenantId)
  const unit = unitIn(units, id)
  const scope = callerScope(permissions)
  scope.require(seePeople(unit.path))

  const repo = await memberAccessRepo(env, company.shardId)
  const active = activeIds(units)
  const holders = activeHolders(
    await repo.onUnits({ tenantId: company.tenantId, unitIds: pathIds(unit.path) }),
    active,
  )
  const { here, above } = accessOf(unit.path, memberAccessesOf(holders))
  // Whom the reader sees, by the rule of the record: an access in the reader's branches. Those with none on the way up
  // may have one on another unit, which is asked only of them.
  const seenIn = (rows: typeof holders) =>
    rows.filter((row) => scope.allows(seePeople(row.unitPath))).map(({ memberId }) => memberId)
  const seen = new Set(seenIn(holders))
  const others = await repo.ofMembers({
    tenantId: company.tenantId,
    memberIds: above.map(({ memberId }) => memberId).filter((memberId) => !seen.has(memberId)),
  })
  for (const memberId of seenIn(activeHolders(others, active))) seen.add(memberId)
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
          isSeen: seen.has(memberId),
        }
      })
      .sort((a, b) => byName(a.person, b.person)),
  }
}
