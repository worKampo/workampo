import { describe, expect, it } from 'vitest'

// Ticket #73: the name and the kind of a unit, and the name that cannot repeat among siblings. The module does
// not exist yet: it is loaded at run time, so the file compiles and only these `it.fails` tests fail until it
// does. The implementer turns the loader into a plain import and keeps the types.
type Parsed = { ok: true; value: string } | { ok: false; reason: 'required' | 'too_long' }
type Sibling = { id: string; name: string }
type UnitNameModule = {
  UNIT_NAME_MAX: number
  UNIT_KIND_MAX: number
  parseUnitName: (text: string) => Parsed
  parseUnitKind: (text: string) => Parsed
  // Whether `name` is taken by a sibling, case-insensitively (Spanish lower case); `selfId` is the unit being
  // renamed or moved, which never collides with itself.
  isNameTaken: (name: string, place: { siblings: readonly Sibling[]; selfId?: string }) => boolean
}

async function load() {
  const path = './unit-name'
  const module: UnitNameModule = await import(/* @vite-ignore */ path)
  return module
}

const NORTE: Sibling[] = [
  { id: 'an', name: 'Almacén Norte' },
  { id: 'on', name: 'Oficina Norte' },
]

describe('parseUnitName', () => {
  it.fails('@id:companies-73-3 a name is trimmed and kept as typed', async () => {
    const { parseUnitName } = await load()

    expect(parseUnitName('  Almacén Este  ')).toEqual({ ok: true, value: 'Almacén Este' })
  })

  it.fails('@id:companies-73-7 an empty or blank name is required', async () => {
    const { parseUnitName } = await load()

    expect(parseUnitName('')).toEqual({ ok: false, reason: 'required' })
    expect(parseUnitName('   \t ')).toEqual({ ok: false, reason: 'required' })
  })

  it.fails('@id:companies-73-3 a name holds 60 characters, accents included, and not 61', async () => {
    const { parseUnitName, UNIT_NAME_MAX } = await load()

    expect(UNIT_NAME_MAX).toBe(60)
    expect(parseUnitName('ñ'.repeat(60))).toEqual({ ok: true, value: 'ñ'.repeat(60) })
    expect(parseUnitName('ñ'.repeat(61))).toEqual({ ok: false, reason: 'too_long' })
  })

  it.fails('@id:companies-73-3 the limit counts after trimming', async () => {
    const { parseUnitName } = await load()

    expect(parseUnitName(`  ${'a'.repeat(60)}  `)).toEqual({ ok: true, value: 'a'.repeat(60) })
  })

  it.fails('@id:companies-73-3 markup and other scripts are plain text, kept exactly', async () => {
    const { parseUnitName } = await load()
    const name = '<b>Ñandú</b> Ελλάδα 日本'

    expect(parseUnitName(name)).toEqual({ ok: true, value: name })
  })
})

describe('parseUnitKind', () => {
  it.fails('@id:companies-73-8 a kind is trimmed, required and holds 40 characters, not 41', async () => {
    const { parseUnitKind, UNIT_KIND_MAX } = await load()

    expect(UNIT_KIND_MAX).toBe(40)
    expect(parseUnitKind('  Departamento ')).toEqual({ ok: true, value: 'Departamento' })
    expect(parseUnitKind('  ')).toEqual({ ok: false, reason: 'required' })
    expect(parseUnitKind('é'.repeat(40))).toEqual({ ok: true, value: 'é'.repeat(40) })
    expect(parseUnitKind('é'.repeat(41))).toEqual({ ok: false, reason: 'too_long' })
  })
})

describe('isNameTaken', () => {
  it.fails('@id:companies-73-4 a sibling with the same name in another case takes it, accented capitals too', async () => {
    const { isNameTaken } = await load()

    expect(isNameTaken('almacén norte', { siblings: NORTE })).toBe(true)
    expect(isNameTaken('ALMACÉN NORTE', { siblings: NORTE })).toBe(true)
    expect(isNameTaken('Oficina Norte', { siblings: NORTE })).toBe(true)
  })

  it.fails('@id:companies-73-4 the same name under another parent is free: only the siblings given count', async () => {
    const { isNameTaken } = await load()

    expect(isNameTaken('almacén norte', { siblings: [{ id: 'as', name: 'Almacén Sur' }] })).toBe(
      false,
    )
    expect(isNameTaken('almacén norte', { siblings: [] })).toBe(false)
  })

  it.fails('@id:companies-73-4 only case is ignored: a name without its accent is another name', async () => {
    const { isNameTaken } = await load()

    expect(isNameTaken('Almacen Norte', { siblings: NORTE })).toBe(false)
  })

  it.fails('@id:companies-73-6 a unit never collides with itself, so it can change the case of its own name', async () => {
    const { isNameTaken } = await load()

    expect(isNameTaken('ALMACÉN NORTE', { siblings: NORTE, selfId: 'an' })).toBe(false)
    expect(isNameTaken('oficina norte', { siblings: NORTE, selfId: 'an' })).toBe(true)
  })

  it.fails('@id:companies-73-4 non-Latin capitals fold too', async () => {
    const { isNameTaken } = await load()

    expect(isNameTaken('ΕΛΛΆΔΑ', { siblings: [{ id: 'gr', name: 'Ελλάδα' }] })).toBe(true)
  })
})
