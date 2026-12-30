import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import type { Person } from '../units.unit-people.logic'
import { previewMark } from '../units.unit-preview-mark.logic'
import { type Company, seePeople } from '../units.unit-scope.logic'
import { moveEffect, moveMarkParts, movePlace, refuse } from './move-unit.logic'

// Who would lose the access to the unit and who would gain it, served only to whoever may make that move and
// sees the unit's people, with the mark the move sends back. The same place changes nothing.
export async function previewMove(
  env: GlobalDbEnv,
  place: { company: Company; permissions: MemberPermissions; id: string; parentId: string },
): Promise<{ loses: Person[]; gains: Person[]; previewMark: string }> {
  const { company } = place
  const { scope, units, unit, target, check } = await movePlace(env, place)
  scope.require(seePeople(unit.path))
  if (!check.ok && check.reason !== 'same_place') refuse(check.reason)
  const { loses, gains } = check.ok
    ? await moveEffect(env, { company, units, unit, target })
    : { loses: [], gains: [] }

  return { loses, gains, previewMark: await previewMark(moveMarkParts({ loses, gains })) }
}
