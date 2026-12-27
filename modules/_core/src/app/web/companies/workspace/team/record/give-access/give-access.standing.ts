import type { PlacedUnit } from '../../_shared/unit-path/unit-path'
import { type Access, accessNote } from '../access-notes/access-notes'

export type Standing =
  | { kind: 'new' }
  // They already have exactly this access: it is not added.
  | { kind: 'repeated' }
  // They have another role in that unit: one access per unit (ADR-0072), so giving this one changes it.
  | { kind: 'changes'; from: Access }
  // Another one, in a unit above, already gives the same or more; it can be added all the same.
  | { kind: 'covered'; by: Access }

// What giving an access would do to the ones a person has.
export function standingOf(
  units: readonly PlacedUnit[],
  { access, all }: { access: Access; all: readonly Access[] },
): Standing {
  const held = all.find(({ unit }) => unit.id === access.unit.id)
  if (held)
    return held.roleKey === access.roleKey ? { kind: 'repeated' } : { kind: 'changes', from: held }
  const note = accessNote(units, { access, all })

  return note.kind === 'covered' ? note : { kind: 'new' }
}
