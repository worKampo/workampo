import { describe, expect, it } from 'vitest'
import { type EntryUnit, unitPaths } from './unit-paths'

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
// Written before paths were stored; `stored` gives its units the path they had in a tree.
const entry = (direct: string[], above: string[]) => {
  const unit = (id: string, isDirect: boolean): EntryUnit => ({ id, isDirect, path: null })

  return [...above.map((id) => unit(id, false)), ...direct.map((id) => unit(id, true))]
}
const stored = (units: ReturnType<typeof entry>, then = today) =>
  units.map((unit) => ({ ...unit, path: then.get(unit.id) ?? null }))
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

  it('@id:companies-646-1 a stored path wins over the tree today', () => {
    const tree = new Map([
      ...today,
      ['almacen', 'company/almacen/'],
      ['norte', 'company/almacen/norte/'],
      ['muelle', 'company/almacen/norte/muelle/'],
    ])

    expect(pathsOf(stored(entry(['muelle'], ['almacen', 'company', 'norte'])), { tree })).toEqual({
      muelle: ['norte', 'almacen', 'muelle'],
    })
  })

  it('@id:companies-646-2 gives each of several units its stored path, whatever moved since', () => {
    const tree = new Map([...today, ['almacen', 'company/sur/almacen/']])

    expect(pathsOf(stored(entry(['norte', 'almacen'], ['company'])), { tree })).toEqual({
      norte: ['norte'],
      almacen: ['norte', 'almacen'],
    })
  })

  it('@id:companies-646-3 a move shows the stored path, without the place it left', () => {
    const then = new Map([...today, ['almacen', 'company/sur/almacen/']])
    const units = stored(entry(['almacen'], ['norte', 'sur', 'company']), then)

    expect(pathsOf(units, { movedTo: 'sur' })).toEqual({ almacen: ['sur', 'almacen'] })
  })

  it('the company alone is its own path when it is stored too', () => {
    expect(pathsOf(stored(entry(['company'], [])))).toEqual({ company: ['company'] })
  })

  it('a stored path never names a unit the entry does not hold', () => {
    expect(pathsOf(stored(entry(['almacen'], ['company'])))).toEqual({ almacen: ['almacen'] })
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
