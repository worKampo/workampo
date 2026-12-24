import { pathIds } from '../../units/unit-tree/unit-tree'

// The units an entry holds: the ones it touches (`isDirect`) and the ones above them, each with the path it had
// then, or null in an entry written before paths were stored.
export type EntryUnit = { id: string; isDirect: boolean; path: string | null }

// The path of each unit an entry touches, as ids from under the root down to the unit; the root alone is the whole
// company. An entry without stored paths says which units were above, not in what order, so the order is that of the
// tree today: right unless those units moved among themselves since.
export function unitPaths(
  units: readonly EntryUnit[],
  {
    companyId,
    movedTo,
    today,
  }: {
    companyId: string
    // A move holds what was above on both sides: its path is the one it left the unit in.
    movedTo: string | null
    // The path each unit has in the tree today, by its id.
    today: ReadonlyMap<string, string>
  },
): Map<string, string[]> {
  const held = new Set(units.map(({ id }) => id))
  const direct = units.filter(({ isDirect }) => isDirect)
  const idsOf = (id: string) => pathIds(today.get(id) ?? '')
  const above = ({ id, path }: EntryUnit): string[] => {
    if (path !== null) return pathIds(path)
    if (movedTo !== null) return [...idsOf(movedTo).filter((up) => up !== movedTo), movedTo]
    // With one unit everything else is above it, wherever it is today.
    if (direct.length === 1)
      return units.map((unit) => unit.id).sort((a, b) => idsOf(a).length - idsOf(b).length)

    return idsOf(id)
  }

  return new Map(
    direct.map((unit) => [
      unit.id,
      unit.id === companyId
        ? [unit.id]
        : [
            ...above(unit).filter((up) => up !== unit.id && up !== companyId && held.has(up)),
            unit.id,
          ],
    ]),
  )
}
