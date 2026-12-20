import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { deactivationCounts } from '#domain/companies/units/unit-access'
import { activeHolders, assignmentsOf } from '../unit-people.logic'
import { activeIds } from '../unit-rows.logic'
import type { Company } from '../unit-scope.logic'
import { activationPlace } from './deactivate-unit.logic'

// What the dialog of «Desactivar…» says: how many units turn off and how many people lose all the access they
// had, served only to whoever may deactivate the unit. Nothing is written.
export async function previewDeactivation(
  env: GlobalDbEnv,
  { company, id }: { company: Company; id: string },
) {
  const { tree, unit } = await activationPlace(env, { company, id })
  const holders = activeHolders(tree.holders, activeIds(tree.units))

  return deactivationCounts(unit.path, tree.units, assignmentsOf(holders))
}
