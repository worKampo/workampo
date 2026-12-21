import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { previewMark } from '../unit-preview-mark.logic'
import type { Company } from '../unit-scope.logic'
import { activationPlace, deactivationOf } from './deactivate-unit.logic'

// What the dialog of «Desactivar…» says: how many units turn off and how many people lose all the access they
// had, served only to whoever may deactivate the unit, with the mark the deactivation sends back. Nothing is
// written.
export async function previewDeactivation(
  env: GlobalDbEnv,
  { company, id }: { company: Company; id: string },
) {
  const effect = deactivationOf(await activationPlace(env, { company, id }))

  return {
    units: effect.unitPaths.length,
    people: effect.memberIds.length,
    previewMark: await previewMark(effect),
  }
}
