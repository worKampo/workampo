import type { UnitRow } from '#app/use-cases/companies/units/units.types'

export type PlacedUnit = Pick<UnitRow, 'id' | 'parentId' | 'name' | 'isRoot' | 'isActive'>

// The units above one, the nearest first, up to the company.
export function unitsAbove(units: readonly PlacedUnit[], id: string): PlacedUnit[] {
  const parentId = units.find((unit) => unit.id === id)?.parentId
  const parent = units.find((unit) => unit.id === parentId)

  return parent ? [parent, ...unitsAbove(units, parent.id)] : []
}

// The names above a unit, from the top down, the company left out. None without the tree.
export const namesAbove = (units: readonly PlacedUnit[], id: string): string[] =>
  unitsAbove(units, id)
    .filter(({ isRoot }) => !isRoot)
    .map((unit) => unit.name)
    .reverse()

// «Sede Norte › Almacén Norte»: the names down to the unit. Only its own name without the tree.
export const unitPath = (
  units: readonly PlacedUnit[],
  { id, name }: { id: string; name: string | null },
): string => [...namesAbove(units, id), name ?? ''].join(' › ')
