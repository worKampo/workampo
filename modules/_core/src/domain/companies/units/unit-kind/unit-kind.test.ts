import { describe, expect, it } from 'vitest'
import {
  CORE_KINDS,
  coreKindOf,
  kindFits,
  kindName,
  kindOf,
  kindsFor,
  kindsInOrder,
} from './unit-kind'

// The types of unit every company has: how a text is recognised as one, its names and where each can go.

type Language = 'es' | 'en' | 'ca'
type Parent = { isRoot: boolean; kind: string }

const CORE = ['site', 'area', 'team', 'building', 'store']
const NAMES: [kind: string, names: Record<Language, string>][] = [
  ['site', { es: 'Sede', en: 'Site', ca: 'Seu' }],
  ['area', { es: 'Área', en: 'Area', ca: 'Àrea' }],
  ['team', { es: 'Equipo', en: 'Team', ca: 'Equip' }],
  ['building', { es: 'Edificio', en: 'Building', ca: 'Edifici' }],
  ['store', { es: 'Almacén', en: 'Warehouse', ca: 'Magatzem' }],
]
const LANGUAGES: Language[] = ['es', 'en', 'ca']
// Names every object answers to: none is a type of the core.
const INHERITED = ['constructor', '__proto__', 'toString', 'hasOwnProperty']

const inside = (kind: string): Parent => ({ isRoot: false, kind })
const COMPANY: Parent = { isRoot: true, kind: 'company' }

describe('CORE_KINDS', () => {
  it('@id:companies-617-1 the five types, in the order the list offers them', () => {
    expect(CORE_KINDS).toEqual(CORE)
  })
})

describe('coreKindOf', () => {
  it.each(NAMES)(
    '@id:companies-617-2 %s is recognised by its key and by its name in the three languages, in any case and with outer spaces',
    (kind, names) => {
      expect(coreKindOf(kind)).toBe(kind)
      for (const name of Object.values(names)) {
        expect(coreKindOf(name)).toBe(kind)
        expect(coreKindOf(name.toLowerCase())).toBe(kind)
        expect(coreKindOf(name.toUpperCase())).toBe(kind)
        expect(coreKindOf(` \t${name}  `)).toBe(kind)
      }
    },
  )

  it('@id:companies-617-2 accents do not count, typed composed, apart or not at all', () => {
    for (const text of ['Almacén', 'Almace\u0301n', 'almacen', 'ALMACE\u0301N'])
      expect(coreKindOf(text)).toBe('store')
    for (const text of ['Área', 'A\u0301rea', 'A\u0300rea', 'area'])
      expect(coreKindOf(text)).toBe('area')
  })

  it('@id:companies-617-3 a text that only looks like a type of the core is no type of the core', () => {
    for (const text of [
      '',
      '   ',
      'Departamento',
      'Sedes',
      'Sede Norte',
      'Edif',
      'company',
      '日本',
    ])
      expect(coreKindOf(text)).toBeUndefined()
    // The key counts only as it is; «Store» is not a name of the type.
    expect(coreKindOf('Store')).toBeUndefined()
  })

  it.each(INHERITED)('@id:companies-617-3 «%s» is no type of the core', (text) => {
    expect(coreKindOf(text)).toBeUndefined()
  })
})

describe('kindOf', () => {
  it('@id:companies-617-2 a type of the core is kept as its key', () => {
    expect(kindOf('edificio')).toBe('building')
    expect(kindOf(' Magatzem ')).toBe('store')
    expect(kindOf('team')).toBe('team')
  })

  it('@id:companies-617-3 an own type is kept as written, trimmed and in NFC', () => {
    expect(kindOf('  Departamento ')).toBe('Departamento')
    expect(kindOf('dEPARTAMENTO')).toBe('dEPARTAMENTO')
    expect(kindOf('Seccio\u0301n')).toBe('Sección')
    for (const text of INHERITED) expect(kindOf(text)).toBe(text)
  })
})

describe('kindName', () => {
  it.each(NAMES)('@id:companies-617-2 %s has its name in each language', (kind, names) => {
    for (const language of LANGUAGES) expect(kindName(kind, language)).toBe(names[language])
  })

  it('@id:companies-617-3 an own type is shown as written in any language', () => {
    for (const language of LANGUAGES)
      for (const kind of ['Departamento', 'sección', ...INHERITED])
        expect(kindName(kind, language)).toBe(kind)
  })
})

// Where each type of the core can go, whole: what fits inside each parent.
const PLACES: { place: string; parent: Parent; fits: string[] }[] = [
  { place: 'the company', parent: COMPANY, fits: CORE },
  { place: 'a site', parent: inside('site'), fits: ['area', 'team', 'building', 'store'] },
  { place: 'an area', parent: inside('area'), fits: ['area', 'team', 'building', 'store'] },
  { place: 'a team', parent: inside('team'), fits: ['area', 'team', 'store'] },
  { place: 'a building', parent: inside('building'), fits: ['area', 'team', 'store'] },
  { place: 'a store', parent: inside('store'), fits: ['area', 'team', 'store'] },
  {
    place: 'a unit of an own type',
    parent: inside('Departamento'),
    fits: ['area', 'team', 'building', 'store'],
  },
  // Only the root is the company, whatever a unit's type says.
  {
    place: 'a unit whose own type is «company»',
    parent: inside('company'),
    fits: ['area', 'team', 'building', 'store'],
  },
  {
    place: 'a unit whose own type is «constructor»',
    parent: inside('constructor'),
    fits: ['area', 'team', 'building', 'store'],
  },
]

describe('kindFits and kindsFor', () => {
  it.each(PLACES)('@id:companies-617-4 what can go inside $place', ({ parent, fits }) => {
    expect(CORE.filter((kind) => kindFits(kind, parent))).toEqual(fits)
    expect(kindsFor(parent)).toEqual(fits)
  })

  it('@id:companies-617-3 an own type goes anywhere, and is never among the ones of the core', () => {
    for (const { parent } of PLACES) {
      for (const kind of ['Departamento', ...INHERITED]) expect(kindFits(kind, parent)).toBe(true)
      expect(kindsFor(parent)).not.toContain('Departamento')
    }
  })
})

describe('kindsInOrder', () => {
  it('@id:companies-617-2 the types in use come once each, the core ones first, also stored by their name', () => {
    expect(kindsInOrder(['Zona', 'Equipo', 'Sede', 'Taller', 'site', 'team'])).toEqual([
      'site',
      'team',
      'Zona',
      'Taller',
    ])
    expect(kindsInOrder([])).toEqual([])
  })
})
