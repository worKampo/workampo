import type { UnitPickerOption } from '@workampo/ui/forms'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'

// The unit and everything inside it, by the parents the rows name.
export function branchOf(rows: UnitRow[], id: string): Set<string> {
  const ids = new Set([id])
  // The rows come in tree order, so a parent is always seen before its children.
  for (const row of rows) {
    if (row.parentId !== null && ids.has(row.parentId)) ids.add(row.id)
  }

  return ids
}

// The units the person can put something inside: active ones whose inside they manage, minus `exclude`.
// `depth` counts only the units kept, so a branch administrator's picker starts at their own unit.
export function placeOptions({
  rows,
  exclude = new Set<string>(),
  companyNote,
}: {
  rows: UnitRow[]
  exclude?: Set<string>
  companyNote: string
}): UnitPickerOption[] {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const kept = new Set(
    rows
      .filter((row) => row.isActive && row.manageInside && !exclude.has(row.id))
      .map((row) => row.id),
  )
  const options: UnitPickerOption[] = []
  for (const row of rows) {
    if (!kept.has(row.id)) continue
    const names: string[] = [row.name]
    let depth = 0
    for (
      let parent = byId.get(row.parentId ?? '');
      parent;
      parent = byId.get(parent.parentId ?? '')
    ) {
      names.unshift(parent.name)
      if (kept.has(parent.id)) depth += 1
    }
    options.push({
      id: row.id,
      name: row.name,
      depth,
      path: names.join(' › '),
      ...(row.isRoot && { note: companyNote }),
    })
  }

  return options
}

// The picker's button: the company reads «Northwind Logistics (toda la empresa)», never as one place more (note #589);
// a unit, its path, or its name at the top of a branch administrator's picker.
export const placeButton =
  (companyPlace: (name: string) => string) => (option: UnitPickerOption) => {
    if (option.note !== undefined) return companyPlace(option.name)

    return option.depth === 0 ? option.name : (option.path ?? option.name)
  }

// «Sede Norte › Almacén Norte» for a unit's place; the company's own name for the root.
export function placeName(rows: UnitRow[], id: string | null): string {
  return rows.find((row) => row.id === id)?.name ?? ''
}
