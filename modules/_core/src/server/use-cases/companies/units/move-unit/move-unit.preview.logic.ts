import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { Person } from '../unit-people.logic'
import { previewMark } from '../unit-preview-mark.logic'
import type { Company } from '../unit-scope.logic'
import { moveEffect, moveMarkParts, movePlace, refuse } from './move-unit.logic'

// Who would lose the access to the unit and who would gain it, served only to whoever may make that move, with
// the mark the move sends back. The same place changes nothing.
export async function previewMove(
  env: GlobalDbEnv,
  { company, id, parentId }: { company: Company; id: string; parentId: string },
): Promise<{ loses: Person[]; gains: Person[]; previewMark: string }> {
  const { units, unit, target, check } = await movePlace(env, { company, id, parentId })
  if (!check.ok && check.reason !== 'same_place') refuse(check.reason)
  const effect = check.ok
    ? await moveEffect(env, { company, units, unit, target })
    : { loses: [], gains: [] }

  return { ...effect, previewMark: await previewMark(moveMarkParts(effect)) }
}
