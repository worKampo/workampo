import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { kindsInOrder } from '#domain/companies/units/unit-kind/unit-kind'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { readTree, rowsOf } from '../units.unit-rows.logic'
import { type Company, callerScope } from '../units.unit-scope.logic'

// The whole tree for Empresa › Estructura, with no paging: the list filters and searches in the
// browser. `scope` says where the caller manages: the whole company, or the top unit of their branch.
export async function listUnits(
  env: GlobalDbEnv,
  { company, permissions }: { company: Company; permissions: MemberPermissions },
) {
  const scope = callerScope(permissions)
  const [tree, kinds] = await Promise.all([
    readTree(env, company),
    (await unitTreeRepo(env, company.shardId)).kindsInUse(company.tenantId),
  ])
  const { rows, counts } = rowsOf(tree, { company, scope })
  const manageAnywhere = rows.some((row) => row.isRoot && row.manageInside)
  // In tree order, the first row managed inside sits above every other one of the branch.
  const top = manageAnywhere ? undefined : rows.find((row) => row.manageInside)

  return {
    items: rows,
    total: rows.length,
    counts,
    kinds: kindsInOrder(kinds),
    scope: { manageAnywhere, branch: top ? { id: top.id, name: top.name } : null },
  }
}
