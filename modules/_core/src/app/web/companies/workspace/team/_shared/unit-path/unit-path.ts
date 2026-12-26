import type { UnitRow } from '#app/use-cases/companies/units/units.types'

export type PlacedUnit = Pick<UnitRow, 'id' | 'parentId' | 'name' | 'isRoot' | 'isActive'>

// The units above one, the nearest first, up to the company.
export function unitsAbove(units: readonly PlacedUnit[], id: string): PlacedUnit[] {
  const parentId = units.find((unit) => unit.id === id)?.parentId
  const parent = units.find((unit) => unit.id === parentId)

  return parent ? [parent, ...unitsAbove(units, parent.id)] : []
}

// «Sede Norte › Almacén Norte»: the names down to the unit, the company left out. Only its own name without the tree.
export function unitPath(
  units: readonly PlacedUnit[],
  { id, name }: { id: string; name: string | null },
): string {
  const names = unitsAbove(units, id)
    .filter(({ isRoot }) => !isRoot)
    .map((unit) => unit.name)

  return [...names.reverse(), name ?? ''].join(' › ')
}
