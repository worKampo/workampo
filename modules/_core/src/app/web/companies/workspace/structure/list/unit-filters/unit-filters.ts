import type { ListState } from '@workampo/ui/data'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'

const stateOf = (row: UnitRow) => (row.isActive ? 'active' : 'off')

// A row whose administrators the caller cannot see has no `hasAdmin`: it is in neither group (a branch
// administrator sees the whole tree but only their branch's administrators), and a caller who sees none is
// not offered the group.
const HIDDEN = 'hidden'
export function adminOf(row: UnitRow) {
  if (row.hasAdmin === undefined) return HIDDEN
  return row.hasAdmin ? 'with' : 'without'
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

const OF: Record<string, (row: UnitRow) => string> = {
  kind: (row) => row.kind,
  admin: adminOf,
}

// «Activa» is the state group's default and the list shows only active units unless the person asks for
// the deactivated or all: the table leaves a default out of its filters, so the rows are cut here.
// An address that clears a view's state leaves it empty: the default too.
type Asked = Pick<ListState, 'f' | 'q'>
const stateValues = (state: Asked) => (state.f.state?.length ? state.f.state : ['active'])
const onlyState = (state: ListState, wanted: string) =>
  stateValues(state).every((value) => value === wanted)

// The rows the list starts from. Asking only for the active or only for the deactivated units cuts the others here,
// ancestors included: a deactivated unit under an active one is listed on its own, with no dimmed ancestor that is not
// part of the answer (the tree puts a row whose parent is absent at the top).
export function visibleRows(rows: UnitRow[], state: ListState) {
  if (onlyState(state, 'active')) return rows.filter((row) => row.isActive)
  if (onlyState(state, 'off')) return rows.filter((row) => !row.isActive)

  return rows
}

// The state group's test: «all» takes every unit.
export const stateTest = (row: UnitRow, value: string) => value === 'all' || stateOf(row) === value

// The list filters and searches in the browser (the whole tree arrives at once); the page also asks this,
// to show «no results» when the list would draw only the ancestors it keeps.
export function matches(row: UnitRow, state: Asked): boolean {
  const q = plain(state.q.trim())
  if (q && !plain(row.name).includes(q)) return false

  if (!stateValues(state).some((value) => stateTest(row, value))) return false

  return Object.entries(state.f).every(([group, values]) => {
    const of = OF[group]
    return values.length === 0 || of === undefined || values.includes(of(row))
  })
}

// Whether anything but the company matches: the company row is only an ancestor the list keeps for a match.
export const hasResults = (rows: UnitRow[], state: ListState) =>
  rows.some((row) => !row.isRoot && matches(row, state))

// How many units a saved view shows; the company and the ancestors the list keeps for a match are not counted.
export const shownBy = (rows: UnitRow[], state: Asked) =>
  rows.filter((row) => !row.isRoot && matches(row, state)).length

// The counters have no prototype: a kind named `constructor` or `__proto__` is a plain key.
const bucketOf = (): Record<string, number> => Object.create(null)

export function countsOf(rows: UnitRow[]) {
  const counts: Record<string, Record<string, number>> = {
    kind: bucketOf(),
    state: bucketOf(),
    admin: bucketOf(),
  }
  for (const row of rows) {
    if (row.isRoot) continue
    for (const [group, of] of Object.entries({ ...OF, state: stateOf })) {
      const bucket = counts[group] ?? bucketOf()
      const value: string = of(row)
      if (group === 'admin' && value === HIDDEN) continue
      bucket[value] = (bucket[value] ?? 0) + 1
      counts[group] = bucket
    }
  }

  return counts
}
