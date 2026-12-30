import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { previewMark } from '../units.unit-preview-mark.logic'
import { type Company, seePeople } from '../units.unit-scope.logic'
import { activationPlace, deactivationOf } from './deactivate-unit.logic'

// What the dialog of «Desactivar…» says: how many units turn off and how many people lose all the access they
// had, served only to whoever may deactivate the unit and sees its people, with the mark the deactivation sends
// back. Nothing is written.
export async function previewDeactivation(
  env: GlobalDbEnv,
  place: { company: Company; permissions: MemberPermissions; id: string },
) {
  const found = await activationPlace(env, place)
  found.scope.require(seePeople(found.unit.path))
  const effect = deactivationOf(found)

  return {
    units: effect.unitIds.length,
    people: effect.memberIds.length,
    previewMark: await previewMark(effect),
  }
}
