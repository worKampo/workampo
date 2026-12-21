import { describe, expect, it } from 'vitest'
import {
  isNameTaken,
  nameKey,
  parseUnitKind,
  parseUnitName,
  type Sibling,
  UNIT_KIND_MAX,
  UNIT_NAME_MAX,
} from './unit-name'

// The name and the kind of a unit, and the name that cannot repeat among siblings.

const NORTE: Sibling[] = [
  { id: 'an', name: 'Almacén Norte' },
  { id: 'on', name: 'Oficina Norte' },
]

describe('parseUnitName', () => {
  it('@id:companies-73-3 a name is trimmed and kept as typed', () => {
    expect(parseUnitName('  Almacén Este  ')).toEqual({ ok: true, value: 'Almacén Este' })
  })

  it('@id:companies-73-7 an empty or blank name is required', () => {
    expect(parseUnitName('')).toEqual({ ok: false, reason: 'required' })
    expect(parseUnitName('   \t ')).toEqual({ ok: false, reason: 'required' })
  })

  it('@id:companies-73-3 a name holds 60 characters, accents included, and not 61', () => {
    expect(UNIT_NAME_MAX).toBe(60)
    expect(parseUnitName('ñ'.repeat(60))).toEqual({ ok: true, value: 'ñ'.repeat(60) })
    expect(parseUnitName('ñ'.repeat(61))).toEqual({ ok: false, reason: 'too_long' })
  })

  it('@id:companies-73-3 the limit counts after trimming', () => {
    expect(parseUnitName(`  ${'a'.repeat(60)}  `)).toEqual({ ok: true, value: 'a'.repeat(60) })
  })

  it('@id:companies-73-3 markup and other scripts are plain text, kept exactly', () => {
    const name = '<b>Ñandú</b> Ελλάδα 日本'

    expect(parseUnitName(name)).toEqual({ ok: true, value: name })
  })
})

// Note 573: «é» as one character or as «e» plus a combining accent.
const DECOMPOSED = 'Almace\u0301n Norte'

describe('one name however its accent was typed', () => {
  it('@id:companies-73-4 a name is kept in NFC', () => {
    expect(parseUnitName(DECOMPOSED)).toEqual({ ok: true, value: 'Almacén Norte' })
  })

  it('@id:companies-73-8 a kind is kept in NFC', () => {
    expect(parseUnitKind('A\u0301rea')).toEqual({ ok: true, value: 'Área' })
  })

  it('@id:companies-73-4 a sibling stored with the accent composed or not takes the name', () => {
    expect(isNameTaken(DECOMPOSED, { siblings: NORTE })).toBe(true)
    expect(isNameTaken('almacén norte', { siblings: [{ id: 'an', name: DECOMPOSED }] })).toBe(true)
    expect(nameKey(DECOMPOSED)).toBe(nameKey('Almacén Norte'))
  })
})

describe('parseUnitKind', () => {
  it('@id:companies-73-8 a kind is trimmed, required and holds 40 characters, not 41', () => {
    expect(UNIT_KIND_MAX).toBe(40)
    expect(parseUnitKind('  Departamento ')).toEqual({ ok: true, value: 'Departamento' })
    expect(parseUnitKind('  ')).toEqual({ ok: false, reason: 'required' })
    expect(parseUnitKind('é'.repeat(40))).toEqual({ ok: true, value: 'é'.repeat(40) })
    expect(parseUnitKind('é'.repeat(41))).toEqual({ ok: false, reason: 'too_long' })
  })
})

describe('isNameTaken', () => {
  it('@id:companies-73-4 a sibling with the same name in another case takes it, accented capitals too', () => {
    expect(isNameTaken('almacén norte', { siblings: NORTE })).toBe(true)
    expect(isNameTaken('ALMACÉN NORTE', { siblings: NORTE })).toBe(true)
    expect(isNameTaken('Oficina Norte', { siblings: NORTE })).toBe(true)
  })

  it('@id:companies-73-4 the same name under another parent is free: only the siblings given count', () => {
    expect(isNameTaken('almacén norte', { siblings: [{ id: 'as', name: 'Almacén Sur' }] })).toBe(
      false,
    )
    expect(isNameTaken('almacén norte', { siblings: [] })).toBe(false)
  })

  it('@id:companies-73-4 only case is ignored: a name without its accent is another name', () => {
    expect(isNameTaken('Almacen Norte', { siblings: NORTE })).toBe(false)
  })

  it('@id:companies-73-6 a unit never collides with itself, so it can change the case of its own name', () => {
    expect(isNameTaken('ALMACÉN NORTE', { siblings: NORTE, selfId: 'an' })).toBe(false)
    expect(isNameTaken('oficina norte', { siblings: NORTE, selfId: 'an' })).toBe(true)
  })

  it('@id:companies-73-4 non-Latin capitals fold too', () => {
    expect(isNameTaken('ΕΛΛΆΔΑ', { siblings: [{ id: 'gr', name: 'Ελλάδα' }] })).toBe(true)
  })

  it('@id:companies-73-4 a final sigma is the same letter as a sigma, in either direction', () => {
    expect(isNameTaken('οσ', { siblings: [{ id: 'gr', name: 'ΟΣ' }] })).toBe(true)
    expect(isNameTaken('ΟΣ', { siblings: [{ id: 'gr', name: 'οσ' }] })).toBe(true)
    expect(isNameTaken('ος', { siblings: [{ id: 'gr', name: 'οσ' }] })).toBe(true)
    expect(isNameTaken('ΟΣ', { siblings: [{ id: 'gr', name: 'οσ' }], selfId: 'gr' })).toBe(false)
    // Accents still make another name.
    expect(isNameTaken('όσ', { siblings: [{ id: 'gr', name: 'ΟΣ' }] })).toBe(false)
  })
})

describe('nameKey', () => {
  it('@id:companies-73-4 two names collide exactly when their keys are equal', () => {
    expect(nameKey('ALMACÉN NORTE')).toBe(nameKey('almacén norte'))
    expect(nameKey('ΟΣ')).toBe(nameKey('οσ'))
    expect(nameKey('Almacen Norte')).not.toBe(nameKey('Almacén Norte'))
  })
})
