import { describe, expect, it } from 'vitest'

// Ticket #455, first wave (T1): `alt-key.ts` does not exist yet. It is loaded at run time through a
// computed path, so typecheck passes and only these `it.fails` tests fail until T4 builds it; then the
// loader becomes `import { ALT_KEY_CONSONANTS, newAltKey, normalizeAltKey } from './alt-key'` and the
// marks become `it`.
//
// The seam: `newAltKey(randomInt?)`, where `randomInt(max)` gives a whole number in [0, max). It draws one
// number per character, in order: three consonants with max 20 (an index into ALT_KEY_CONSONANTS), then
// four digits with max 10. Without it, it uses a cryptographic random source.
type RandomInt = (max: number) => number
type AltKeyModule = {
  ALT_KEY_CONSONANTS: string
  newAltKey: (randomInt?: RandomInt) => string
  normalizeAltKey: (text: string) => string | null
}

const ALT_KEY_PATH = './alt-key'

async function altKeyRule(): Promise<AltKeyModule> {
  const module: Partial<AltKeyModule> = await import(/* @vite-ignore */ ALT_KEY_PATH)
  const { ALT_KEY_CONSONANTS, newAltKey, normalizeAltKey } = module
  if (!(ALT_KEY_CONSONANTS && newAltKey && normalizeAltKey))
    throw new Error(`${ALT_KEY_PATH} is not built yet`)

  return { ALT_KEY_CONSONANTS, newAltKey, normalizeAltKey }
}

const FORMAT = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/

// A random source that answers these numbers in turn and records the max of each draw.
function scripted(numbers: number[]) {
  const maxes: number[] = []
  const randomInt: RandomInt = (max) => {
    maxes.push(max)
    const next = numbers.shift()
    if (next === undefined) throw new Error('drew more numbers than scripted')

    return next
  }

  return { randomInt, maxes }
}

describe('ALT_KEY_CONSONANTS', () => {
  it.fails('@id:access-455-1 are the 20 consonants without vowels, Ñ or Q, in order', async () => {
    const { ALT_KEY_CONSONANTS } = await altKeyRule()

    expect(ALT_KEY_CONSONANTS).toBe('BCDFGHJKLMNPRSTVWXYZ')
    expect(ALT_KEY_CONSONANTS).not.toMatch(/[AEIOUÑQ]/)
  })
})

describe('newAltKey', () => {
  it.fails('@id:access-455-1 draws three consonants and four digits, one number per character', async () => {
    const { newAltKey } = await altKeyRule()
    const first = scripted([0, 1, 2, 3, 4, 5, 6])
    const last = scripted([19, 19, 19, 9, 9, 9, 9])

    expect(newAltKey(first.randomInt)).toBe('BCD-3456')
    expect(first.maxes).toEqual([20, 20, 20, 10, 10, 10, 10])
    expect(newAltKey(last.randomInt)).toBe('ZZZ-9999')
  })

  it.fails('@id:access-455-1 BKR-4827 is the code of the draws B, K, R, 4, 8, 2, 7', async () => {
    const { ALT_KEY_CONSONANTS, newAltKey } = await altKeyRule()
    const letters = [...'BKR'].map((letter) => ALT_KEY_CONSONANTS.indexOf(letter))

    expect(newAltKey(scripted([...letters, 4, 8, 2, 7]).randomInt)).toBe('BKR-4827')
  })

  it.fails('@id:access-455-1 without a source it gives random codes of the format, never sequential', async () => {
    const { newAltKey } = await altKeyRule()

    const codes = Array.from({ length: 2000 }, () => newAltKey())

    for (const code of codes) expect(code).toMatch(FORMAT)
    // 2000 draws of 8·10⁷ codes: a repeat is about a 2.5% chance, a run of them means a counter.
    expect(new Set(codes).size).toBeGreaterThan(1990)
    // Every consonant comes up first, and every digit last: uniform, not a fixed prefix or suffix.
    expect(new Set(codes.map((code) => code[0])).size).toBe(20)
    expect(new Set(codes.map((code) => code[7])).size).toBe(10)
  })

  it.fails('@id:access-455-4 a new code is already in its normal form', async () => {
    const { newAltKey, normalizeAltKey } = await altKeyRule()

    for (let i = 0; i < 50; i++) {
      const code = newAltKey()
      expect(normalizeAltKey(code)).toBe(code)
    }
  })
})

describe('normalizeAltKey', () => {
  it.fails('@id:access-455-4 reads a code typed in lower case, without the hyphen or with a space', async () => {
    const { normalizeAltKey } = await altKeyRule()

    expect(normalizeAltKey('bkr4827')).toBe('BKR-4827')
    expect(normalizeAltKey('BKR 4827')).toBe('BKR-4827')
    expect(normalizeAltKey('BKR-4827')).toBe('BKR-4827')
    expect(normalizeAltKey('  bKr - 4827 ')).toBe('BKR-4827')
    expect(normalizeAltKey('BKR--4827')).toBe('BKR-4827')
  })

  it.fails('@id:access-455-4 an O or an I among the digits counts as 0 or 1', async () => {
    const { normalizeAltKey } = await altKeyRule()

    expect(normalizeAltKey('bkr-48i7')).toBe('BKR-4817')
    expect(normalizeAltKey('BKR-48I7')).toBe('BKR-4817')
    expect(normalizeAltKey('BKR-4O27')).toBe('BKR-4027')
    expect(normalizeAltKey('bkr-oo1i')).toBe('BKR-0011')
  })

  it.fails('@id:access-455-4 an O or an I among the consonants is not turned into a digit', async () => {
    const { normalizeAltKey } = await altKeyRule()

    for (const text of ['OKR-4827', 'BIR-4827', 'BK0-4827', 'B1R-4827'])
      expect(normalizeAltKey(text), text).toBeNull()
  })

  it.fails('@id:access-455-4 a vowel, a Q or Ñ, a wrong length or other characters are not codes', async () => {
    const { normalizeAltKey } = await altKeyRule()

    for (const text of [
      'BKA-4827',
      'BKE-4827',
      'UKR-4827',
      'BKQ-4827',
      'BKÑ-4827',
      'BK-4827',
      'BKRS-4827',
      'BKR-482',
      'BKR-48270',
      'BKR-48.7',
      'BKR_4827',
      '4827-BKR',
      'BKR-4827'.repeat(100),
    ])
      expect(normalizeAltKey(text), text).toBeNull()
  })

  it.fails('@id:access-455-4 empty or blank text is not a code', async () => {
    const { normalizeAltKey } = await altKeyRule()

    for (const text of ['', ' ', '-', ' - ', '\u00a0']) expect(normalizeAltKey(text)).toBeNull()
  })

  it.fails('@id:access-455-4 look-alike letters and digits of other scripts are not codes', async () => {
    const { normalizeAltKey } = await altKeyRule()

    for (const text of [
      // Cyrillic В, К and Р.
      'ВКР-4827',
      // Arabic-Indic digits.
      'BKR-٤٨٢٧',
      // A Turkish İ among the digits.
      'BKR-48İ7',
      // An accented consonant and a combining mark.
      'BKŔ-4827',
      'BKR\u0301-4827',
    ])
      expect(normalizeAltKey(text), text).toBeNull()
  })
})
