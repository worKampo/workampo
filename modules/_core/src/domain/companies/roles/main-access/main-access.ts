import { isRootPath, pathIds } from '../../units/unit-tree/unit-tree'
import { type Role, strongestRole } from '../strongest-role/strongest-role'

export type HeldAccess = {
  roleKey: string
  // Null only on a root whose copy of the company's name has not arrived.
  unitName: string | null
  unitPath: string
  unitIsActive: boolean
}

export type MainAccess = {
  role: Role
  // Null on the root: it is the whole company.
  unit: string | null
  // How many more accesses the person has, on units that are on.
  more: number
}

// Never null below the root, where null would read as the whole company.
const nameOf = ({ unitName }: HeldAccess) => unitName ?? ''

// The one access a person is told by: the one on the whole company or, without it, the strongest; with the same role,
// the nearest to the company, and then the first by name. One on a unit that is off, or with a key that is not a
// role, counts for nothing.
export function mainAccess(held: readonly HeldAccess[]): MainAccess | undefined {
  const accesses = held.filter(
    ({ roleKey, unitIsActive }) => unitIsActive && strongestRole([roleKey]),
  )
  const onRoot = accesses.filter(({ unitPath }) => isRootPath(unitPath))
  const candidates = onRoot.length > 0 ? onRoot : accesses
  const role = strongestRole(candidates.map(({ roleKey }) => roleKey))
  const [first] = candidates
    .filter(({ roleKey }) => roleKey === role)
    .toSorted(
      (a, b) =>
        pathIds(a.unitPath).length - pathIds(b.unitPath).length ||
        nameOf(a).localeCompare(nameOf(b)),
    )
  if (!role || !first) return undefined

  return {
    role,
    unit: isRootPath(first.unitPath) ? null : nameOf(first),
    more: accesses.length - 1,
  }
}
