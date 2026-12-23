import { describe, expect, it } from 'vitest'
import { unitPaths } from './unit-paths'

// The tree today: company › norte › almacen › muelle, company › sur, company › finanzas.
const companyId = 'company'
const today = new Map([
  ['company', 'company/'],
  ['norte', 'company/norte/'],
  ['almacen', 'company/norte/almacen/'],
  ['muelle', 'company/norte/almacen/muelle/'],
  ['sur', 'company/sur/'],
  ['finanzas', 'company/finanzas/'],
])
const entry = (direct: string[], above: string[]) => [
  ...above.map((id) => ({ id, isDirect: false })),
  ...direct.map((id) => ({ id, isDirect: true })),
]
const pathsOf = (
  units: ReturnType<typeof entry>,
  { movedTo = null, tree = today }: { movedTo?: string | null; tree?: Map<string, string> } = {},
) => Object.fromEntries(unitPaths(units, { companyId, movedTo, today: tree }))

describe('unitPaths', () => {
  it('goes from under the company down to the unit, whatever the order of the rows', () => {
    expect(pathsOf(entry(['muelle'], ['almacen', 'company', 'norte']))).toEqual({
      muelle: ['norte', 'almacen', 'muelle'],
    })
  })

  it('the company alone is its own path, and a unit right under it stands alone', () => {
    expect(pathsOf(entry(['company'], []))).toEqual({ company: ['company'] })
    expect(pathsOf(entry(['sur'], ['company']))).toEqual({ sur: ['sur'] })
  })

  it('@id:companies-596-2 gives each of several units its own path', () => {
    expect(pathsOf(entry(['finanzas', 'almacen'], ['norte', 'company']))).toEqual({
      finanzas: ['finanzas'],
      almacen: ['norte', 'almacen'],
    })
  })

  it('a unit inside another touched one goes through it', () => {
    expect(pathsOf(entry(['norte', 'almacen'], ['company']))).toEqual({
      norte: ['norte'],
      almacen: ['norte', 'almacen'],
    })
  })

  it('@id:companies-596-1 a move ends where it left the unit, not where it was', () => {
    const units = entry(['almacen'], ['norte', 'sur', 'company'])

    expect(pathsOf(units, { movedTo: 'sur' })).toEqual({ almacen: ['sur', 'almacen'] })
    expect(pathsOf(units, { movedTo: 'company' })).toEqual({ almacen: ['almacen'] })
  })

  it('keeps the path of then when the unit moved since', () => {
    const tree = new Map([...today, ['almacen', 'company/sur/almacen/']])

    expect(pathsOf(entry(['almacen'], ['norte', 'company']), { tree })).toEqual({
      almacen: ['norte', 'almacen'],
    })
  })

  it('never names a unit the entry does not hold', () => {
    const tree = new Map([
      ...today,
      ['almacen', 'company/sur/almacen/'],
      ['norte', 'company/sur/norte/'],
    ])

    expect(pathsOf(entry(['finanzas', 'almacen'], ['norte', 'company']), { tree })).toEqual({
      finanzas: ['finanzas'],
      almacen: ['almacen'],
    })
  })
})
