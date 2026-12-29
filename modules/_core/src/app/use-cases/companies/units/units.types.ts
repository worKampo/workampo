import type { listUnits } from '../_api/units.api'

// What the pages of Estructura read, named once from the API's answers.
export type UnitList = Awaited<ReturnType<typeof listUnits>>
export type UnitRow = UnitList['items'][number]
