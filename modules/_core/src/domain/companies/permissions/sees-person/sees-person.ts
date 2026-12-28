import { coreModule } from '#module'
import { isRootPath } from '../../units/unit-tree/unit-tree'
import { branchesOf, can, type MemberAccess } from '../can/can'

const VIEW_PEOPLE = coreModule.actions['core.members.view']

// Whether the caller sees in Equipo someone who holds these accesses (#410, #721): one of them is on an active unit
// where the caller may see people, or the caller sees the whole company. Someone they do not see does not exist for them.
export function seesPerson(
  access: MemberAccess,
  held: readonly { unitPath: string; isUnitActive: boolean }[],
): boolean {
  return (
    branchesOf(access, VIEW_PEOPLE).some(isRootPath) ||
    held.some(
      ({ unitPath, isUnitActive }) =>
        isUnitActive && can(access, { action: VIEW_PEOPLE, unitPath }),
    )
  )
}
